import secrets
from pathlib import Path

root = Path(__file__).resolve().parent.parent
template = (root / ".env.example").read_text(encoding="utf-8")
values = {"POSTGRES_PASSWORD": secrets.token_urlsafe(29), "BOOTSTRAP_KEY": secrets.token_urlsafe(36)}
for name, value in values.items():
    template = template.replace(f"{name}=\n", f"{name}={value}\n", 1)
try:
    with (root / ".env").open("x", encoding="utf-8") as file:
        file.write(template)
except FileExistsError:
    raise SystemExit(".env already exists. Existing credentials were kept.") from None
print(".env created. Copy BOOTSTRAP_KEY from that file into CORTEX when you connect.")

