//! An in-memory BM25 and cosine index with reciprocal rank fusion.
use rust_stemmers::{Algorithm, Stemmer};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};
use unicode_segmentation::UnicodeSegmentation;

/// Normalize Unicode words and stem English terms.
pub fn tokenize(text: &str) -> Vec<String> {
    let stemmer = Stemmer::create(Algorithm::English);
    text.unicode_words()
        .map(str::to_lowercase)
        .filter(|word| {
            !matches!(
                word.as_str(),
                "a" | "an"
                    | "and"
                    | "as"
                    | "at"
                    | "be"
                    | "by"
                    | "for"
                    | "from"
                    | "in"
                    | "is"
                    | "of"
                    | "on"
                    | "or"
                    | "that"
                    | "the"
                    | "to"
                    | "was"
                    | "with"
            )
        })
        .map(|word| {
            if word.is_ascii() {
                stemmer.stem(&word).into_owned()
            } else {
                word
            }
        })
        .collect()
}

/// Split by word count, preferring sentence ends. Overlap is measured in words.
pub fn chunk(text: &str, max_words: usize, overlap: usize) -> Vec<String> {
    if max_words == 0 || overlap >= max_words {
        return Vec::new();
    }
    let mut words = Vec::new();
    let mut boundaries = Vec::new();
    for sentence in text.unicode_sentences() {
        words.extend(sentence.split_whitespace());
        boundaries.push(words.len());
    }
    let mut chunks = Vec::new();
    let mut start = 0;
    while start < words.len() {
        let limit = start.saturating_add(max_words).min(words.len());
        let end = match boundaries.partition_point(|&boundary| boundary <= limit) {
            0 => limit,
            index if boundaries[index - 1] > start + overlap => boundaries[index - 1],
            _ => limit,
        };
        chunks.push(words[start..end].join(" "));
        if end == words.len() {
            break;
        }
        start = end - overlap;
    }
    chunks
}

/// A ranked match. Scores are only comparable within the same ranking method.
pub type Hit = (String, f64);

/// Index keyed by stable caller-supplied IDs.
#[derive(Default, Serialize, Deserialize)]
pub struct Index {
    lengths: BTreeMap<String, usize>,
    postings: HashMap<String, BTreeMap<String, usize>>,
    vectors: BTreeMap<String, Vec<f32>>,
    total_length: usize,
}

impl Index {
    /// Replace or add a document. A missing embedding excludes it from vector ranking.
    pub fn add_document(&mut self, id: String, text: &str, embedding: Option<Vec<f32>>) {
        if let Some(old_length) = self.lengths.remove(&id) {
            self.total_length -= old_length;
            self.postings.retain(|_, posting| {
                posting.remove(&id);
                !posting.is_empty()
            });
        }
        self.vectors.remove(&id);
        let words = tokenize(text);
        self.lengths.insert(id.clone(), words.len());
        self.total_length += words.len();
        let mut frequencies = HashMap::new();
        for word in words {
            *frequencies.entry(word).or_insert(0) += 1;
        }
        for (word, count) in frequencies {
            self.postings
                .entry(word)
                .or_default()
                .insert(id.clone(), count);
        }
        if let Some(vector) = embedding.filter(|v| v.iter().all(|x| x.is_finite())) {
            self.vectors.insert(id, vector);
        }
    }

    /// Rank matching documents by BM25 with k1=1.2 and b=0.75.
    pub fn search(&self, query: &str, limit: usize) -> Vec<Hit> {
        if self.total_length == 0 {
            return Vec::new();
        }
        let count = self.lengths.len() as f64;
        let average = self.total_length as f64 / count;
        let mut scores = BTreeMap::new();
        let mut seen = HashSet::new();
        for term in tokenize(query)
            .into_iter()
            .filter(|word| seen.insert(word.clone()))
        {
            if let Some(posting) = self.postings.get(&term) {
                let df = posting.len() as f64;
                let idf = ((count - df + 0.5) / (df + 0.5)).ln_1p();
                for (id, &tf) in posting {
                    let tf = tf as f64;
                    let normalize = 1.2 * (0.25 + 0.75 * self.lengths[id] as f64 / average);
                    *scores.entry(id.clone()).or_insert(0.0) += idf * tf * 2.2 / (tf + normalize);
                }
            }
        }
        top(scores.into_iter().collect(), limit)
    }

    /// Perform exact cosine ranking. Invalid and zero-length vectors are omitted.
    pub fn vector_search(&self, query: &[f32], limit: usize) -> Vec<Hit> {
        let query_norm = norm(query);
        if query_norm <= 0.0 || !query_norm.is_finite() {
            return Vec::new();
        }
        top(
            self.vectors
                .iter()
                .filter_map(|(id, vector)| {
                    let vector_norm = norm(vector);
                    if vector.len() != query.len() || vector_norm <= 0.0 {
                        return None;
                    }
                    let dot: f64 = vector
                        .iter()
                        .zip(query)
                        .map(|(&a, &b)| f64::from(a) * f64::from(b))
                        .sum();
                    Some((
                        id.clone(),
                        (dot / (vector_norm * query_norm)).clamp(-1.0, 1.0),
                    ))
                })
                .collect(),
            limit,
        )
    }

    /// Combine independently ranked keyword and cosine results.
    pub fn hybrid_search(&self, text: &str, vector: &[f32], limit: usize) -> Vec<Hit> {
        let candidates = 100.max(limit.saturating_mul(4));
        let keywords = self.search(text, candidates);
        let vectors = self.vector_search(vector, candidates);
        fuse(&[keywords, vectors], limit)
    }

    /// Encode the index as a versioned snapshot for persistence.
    pub fn snapshot(&self) -> serde_json::Result<Vec<u8>> {
        serde_json::to_vec(&(1u32, self))
    }

    /// Restore a supported snapshot.
    pub fn restore(bytes: &[u8]) -> Result<Self, String> {
        let (version, index): (u32, Self) =
            serde_json::from_slice(bytes).map_err(|err| err.to_string())?;
        if version != 1 {
            return Err(format!("Unsupported index format: {version}"));
        }
        if index
            .lengths
            .values()
            .try_fold(0usize, |a, &b| a.checked_add(b))
            != Some(index.total_length)
            || index.postings.values().any(|p| {
                p.iter().any(|(id, &count)| {
                    count == 0 || index.lengths.get(id).is_none_or(|&len| count > len)
                })
            })
            || index
                .vectors
                .keys()
                .any(|id| !index.lengths.contains_key(id))
        {
            return Err("Inconsistent index snapshot".into());
        }
        Ok(index)
    }
}

/// Fuse ranking lists with k=60. Each identifier contributes once per list.
pub fn fuse(lists: &[Vec<Hit>], limit: usize) -> Vec<Hit> {
    let mut scores = BTreeMap::new();
    for list in lists {
        let mut seen = HashSet::new();
        for (rank, (id, _)) in list.iter().filter(|(id, _)| seen.insert(id)).enumerate() {
            *scores.entry(id.clone()).or_insert(0.0) += 1.0 / (61.0 + rank as f64);
        }
    }
    top(scores.into_iter().collect(), limit)
}

fn norm(vector: &[f32]) -> f64 {
    vector
        .iter()
        .map(|&value| f64::from(value).powi(2))
        .sum::<f64>()
        .sqrt()
}

fn top(mut hits: Vec<Hit>, limit: usize) -> Vec<Hit> {
    hits.sort_unstable_by(|a, b| b.1.total_cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    hits.truncate(limit);
    hits
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn replaces_documents_and_keeps_rankings_across_snapshots() {
        let mut index = Index::default();
        index.add_document("a".into(), "running rapidly", Some(vec![1.0, 0.0]));
        index.add_document(
            "b".into(),
            "running running activities",
            Some(vec![0.0, 1.0]),
        );
        assert_eq!(index.search("runs", 1)[0].0, "b");
        assert_eq!(index.vector_search(&[3.0, 0.0], 1)[0].0, "a");
        index.add_document("b".into(), "walking", None);
        let loaded = Index::restore(&index.snapshot().unwrap()).unwrap();
        assert_eq!(loaded.search("runs", 10), index.search("runs", 10));
        assert_eq!(loaded.search("runs", 10).len(), 1);
    }

    proptest! {
        #[test]
        fn chunker_preserves_every_word(words in prop::collection::vec("[a-z]{1,8}", 1..100), max in 1usize..20) {
            let output = chunk(&words.join(" "), max, 0);
            prop_assert!(output.iter().all(|part| part.split_whitespace().count() <= max));
            prop_assert_eq!(output.join(" "), words.join(" "));
        }
    }
}
