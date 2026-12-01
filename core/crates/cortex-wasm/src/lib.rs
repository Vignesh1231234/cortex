use cortex_core::Index;
use wasm_bindgen::prelude::*;

/// Keyword index for documents already authorized by the application.
#[wasm_bindgen]
#[derive(Default)]
pub struct PreviewIndex(Index);

#[wasm_bindgen]
impl PreviewIndex {
    /// Create an empty preview index.
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }

    /// Add or replace a document entry.
    pub fn add_document(&mut self, id: String, text: &str) {
        self.0.add_document(id, text, None);
    }

    /// Return JSON pairs containing identifier and relevance score.
    pub fn search(&self, query: &str, limit: usize) -> Result<String, JsValue> {
        serde_json::to_string(&self.0.search(query, limit))
            .map_err(|err| JsValue::from_str(&err.to_string()))
    }
}
