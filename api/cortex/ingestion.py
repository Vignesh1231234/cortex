import asyncio
import http.client
import ipaddress
import logging
import re
import socket
import ssl
import time
import uuid
from datetime import UTC, datetime, timedelta
from io import BytesIO
from urllib.parse import urljoin, urlsplit

from arq import cron
from arq.connections import RedisSettings
from bs4 import BeautifulSoup
from cortex_native import chunk_text
from pypdf import PdfReader
from sqlalchemy import delete, or_, select, update
from sqlalchemy.orm import undefer

from .db import Chunk, Document, Session
from .providers import ProviderError, embed
from .settings import settings

log = logging.getLogger("cortex.ingestion")
LEASE = timedelta(minutes=12)
MAX_FETCH_SECONDS = 30


class IngestionError(ValueError):
    pass


class PinnedHTTPS(http.client.HTTPSConnection):
    def __init__(self, host: str, address: str) -> None:
        super().__init__(host, 443, timeout=8, context=ssl.create_default_context())
        self.address = address

    def connect(self) -> None:
        raw = socket.create_connection((self.address, self.port), self.timeout)
        try:
            self.sock = self._context.wrap_socket(raw, server_hostname=self.host)
        except BaseException:
            raw.close()
            raise


def public_addresses(host: str, port: int) -> list[str]:
    try:
        records = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except OSError as error:
        raise IngestionError("The source host could not be resolved") from error
    result = sorted({item[4][0] for item in records})
    if not result or any(
        not address.is_global or address.is_multicast or address.is_reserved
        for address in map(ipaddress.ip_address, result)
    ):
        raise IngestionError("Only public source addresses are allowed")
    return result


def fetch_url(url: str, max_bytes: int) -> tuple[bytes, str]:
    deadline = time.monotonic() + MAX_FETCH_SECONDS
    for _ in range(5):
        if time.monotonic() >= deadline:
            raise IngestionError("The source did not respond in time")
        parsed = urlsplit(url)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
        ):
            raise IngestionError("Only public HTTP(S) URLs are accepted")
        port = 443 if parsed.scheme == "https" else 80
        if parsed.port not in {None, port}:
            raise IngestionError("Custom URL ports are not accepted")
        host = parsed.hostname.encode("idna").decode()
        address = public_addresses(host, port)[0]
        connection = (
            PinnedHTTPS(host, address)
            if port == 443
            else http.client.HTTPConnection(address, port, timeout=8)
        )
        path = parsed.path or "/"
        if parsed.query:
            path += "?" + parsed.query
        try:
            connection.request(
                "GET",
                path,
                headers={
                    "Host": parsed.netloc,
                    "User-Agent": "CORTEX/0.1",
                    "Accept-Encoding": "identity",
                },
            )
            response = connection.getresponse()
            if response.status in {301, 302, 303, 307, 308}:
                redirect = response.getheader("Location")
                if not redirect:
                    raise IngestionError("The source redirect has no location")
                url = urljoin(url, redirect)
                continue
            if not 200 <= response.status < 300:
                raise IngestionError(f"The source returned HTTP {response.status}")
            if response.getheader("Content-Encoding", "identity").lower() != "identity":
                raise IngestionError("Compressed source responses are not supported")
            mime = response.headers.get_content_type()
            if mime not in {"text/html", "text/plain", "text/markdown", "application/pdf"}:
                raise IngestionError("The URL did not return HTML, text, Markdown, or PDF")
            data = bytearray()
            while len(data) <= max_bytes:
                if time.monotonic() >= deadline:
                    raise IngestionError("The source did not respond in time")
                block = response.read1(min(65_536, max_bytes + 1 - len(data)))
                if not block:
                    break
                data.extend(block)
            if len(data) > max_bytes:
                raise IngestionError("The source exceeds the upload size limit")
            return bytes(data), mime
        except (OSError, http.client.HTTPException, UnicodeError) as error:
            raise IngestionError("The source could not be downloaded") from error
        finally:
            connection.close()
    raise IngestionError("The source has too many redirects")


def extract(data: bytes, kind: str, max_chars: int) -> str:
    if kind == "pdf":
        try:
            reader = PdfReader(BytesIO(data))
            if reader.is_encrypted or len(reader.pages) > 350:
                raise IngestionError("Encrypted PDFs and PDFs over 350 pages are not supported")
            parts = []
            size = 0
            for page in reader.pages:
                part = page.extract_text() or ""
                size += len(part)
                if size > max_chars:
                    raise IngestionError("The extracted text exceeds the document size limit")
                parts.append(part)
            text = "\n".join(parts)
        except IngestionError:
            raise
        except Exception as error:
            raise IngestionError("Text could not be extracted from the PDF") from error
    elif kind == "html":
        soup = BeautifulSoup(data, "html.parser")
        for element in soup.find_all(["script", "style", "noscript", "nav", "footer"]):
            element.decompose()
        body = soup.find("main") or soup.body or soup
        text = body.get_text(separator=" ", strip=True)
    else:
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise IngestionError("Text and Markdown uploads must use UTF-8") from error
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        raise IngestionError("No searchable text was found")
    if len(text) > max_chars:
        raise IngestionError("The extracted text exceeds the document size limit")
    return text


async def ingest(ctx: dict, identifier: str) -> None:
    doc_id = uuid.UUID(identifier)
    async with Session.begin() as db:
        doc = await db.scalar(
            select(Document)
            .options(undefer(Document.payload))
            .where(Document.id == doc_id)
            .with_for_update()
        )
        now = datetime.now(UTC)
        if doc is None or not (
            doc.status == "queued"
            or doc.status == "indexing"
            and (doc.lease_until is None or doc.lease_until < now)
        ):
            return
        doc.attempt += 1
        attempt = doc.attempt
        doc.status, doc.progress, doc.lease_until = "indexing", 10, now + LEASE
        payload, url, kind = doc.payload, doc.source_url, doc.kind
    config = settings()
    try:
        byte_size = len(payload or b"")
        if url:
            payload, mime = await asyncio.to_thread(fetch_url, url, config.max_upload_bytes)
            byte_size = len(payload)
            kind = {"application/pdf": "pdf", "text/html": "html"}.get(mime, "txt")
        text = await asyncio.to_thread(extract, payload or b"", kind, config.max_document_chars)
        parts = await asyncio.to_thread(chunk_text, text, 175, 30)
        vectors = []
        for start in range(0, len(parts), 32):
            vectors.extend(await embed(parts[start : start + 32]))
            async with Session.begin() as db:
                result = await db.execute(
                    update(Document)
                    .where(
                        Document.id == doc_id,
                        Document.attempt == attempt,
                    )
                    .values(
                        progress=min(95, 25 + 70 * len(vectors) // len(parts)),
                        lease_until=datetime.now(UTC) + LEASE,
                    )
                )
                if result.rowcount != 1:
                    return
        async with Session.begin() as db:
            doc = await db.scalar(
                select(Document)
                .where(
                    Document.id == doc_id,
                    Document.attempt == attempt,
                )
                .with_for_update()
            )
            if doc is None:
                return
            await db.execute(delete(Chunk).where(Chunk.document_id == doc_id))
            db.add_all(
                Chunk(document_id=doc_id, position=i, content=part, embedding=vector)
                for i, (part, vector) in enumerate(zip(parts, vectors, strict=True))
            )
            doc.payload, doc.byte_size = None, byte_size
            doc.status, doc.progress, doc.error, doc.lease_until = "ready", 100, None, None
    except Exception as error:
        reason = (
            str(error)
            if isinstance(error, (IngestionError, ProviderError))
            else "The source could not be indexed"
        )
        if not isinstance(error, (IngestionError, ProviderError)):
            log.exception("Ingestion failed for document %s", doc_id)
        async with Session.begin() as db:
            await db.execute(
                update(Document)
                .where(Document.id == doc_id, Document.attempt == attempt)
                .values(status="failed", error=reason[:300], lease_until=None)
            )


async def recover(ctx: dict) -> None:
    async with Session() as db:
        ids = (
            await db.scalars(
                select(Document.id)
                .where(
                    or_(
                        Document.status == "queued",
                        (Document.status == "indexing")
                        & or_(
                            Document.lease_until.is_(None), Document.lease_until < datetime.now(UTC)
                        ),
                    )
                )
                .order_by(Document.created_at)
                .limit(250)
            )
        ).all()
    redis = ctx["redis"]
    for identifier in ids:
        await redis.enqueue_job(
            "ingest",
            str(identifier),
            _job_id=f"recover:{identifier}:{int(datetime.now(UTC).timestamp()) // 30}",
        )


class WorkerSettings:
    functions = (ingest,)
    redis_settings = RedisSettings.from_dsn(settings().redis_url)
    cron_jobs = (cron(recover, second={0, 30}, run_at_startup=True),)
    max_jobs = 3
    job_timeout = 600
    keep_result = 60
