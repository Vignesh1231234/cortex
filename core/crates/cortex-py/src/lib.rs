use cortex_core::{Hit, Index};
use pyo3::{
    exceptions::{PyIOError, PyRuntimeError, PyValueError},
    prelude::*,
};
use std::{io::Write, path::Path, sync::RwLock};

#[pyclass(name = "Index")]
struct PyIndex(RwLock<Index>);

#[pymethods]
impl PyIndex {
    #[new]
    fn new() -> Self {
        Self(RwLock::new(Index::default()))
    }

    #[pyo3(signature = (id, text, embedding=None))]
    fn add_document(
        &self,
        py: Python<'_>,
        id: String,
        text: String,
        embedding: Option<Vec<f32>>,
    ) -> PyResult<()> {
        py.detach(|| {
            self.0
                .write()
                .map_err(lock_error)?
                .add_document(id, &text, embedding);
            Ok(())
        })
    }

    fn search(&self, py: Python<'_>, query: String, limit: usize) -> PyResult<Vec<Hit>> {
        py.detach(|| Ok(self.0.read().map_err(lock_error)?.search(&query, limit)))
    }

    fn hybrid_search(
        &self,
        py: Python<'_>,
        query: String,
        vector: Vec<f32>,
        limit: usize,
    ) -> PyResult<Vec<Hit>> {
        py.detach(|| {
            Ok(self
                .0
                .read()
                .map_err(lock_error)?
                .hybrid_search(&query, &vector, limit))
        })
    }

    fn save(&self, py: Python<'_>, path: String) -> PyResult<()> {
        py.detach(|| {
            let bytes = self
                .0
                .read()
                .map_err(lock_error)?
                .snapshot()
                .map_err(|error| PyValueError::new_err(error.to_string()))?;
            let target = Path::new(&path);
            let parent = target.parent().filter(|dir| !dir.as_os_str().is_empty());
            let mut temporary = tempfile::NamedTempFile::new_in(parent.unwrap_or(Path::new(".")))
                .map_err(PyIOError::new_err)?;
            temporary.write_all(&bytes).map_err(PyIOError::new_err)?;
            temporary.as_file().sync_all().map_err(PyIOError::new_err)?;
            temporary
                .persist(target)
                .map_err(|error| PyIOError::new_err(error.error))?;
            Ok(())
        })
    }

    #[staticmethod]
    fn load(py: Python<'_>, path: String) -> PyResult<Self> {
        py.detach(|| {
            let bytes = std::fs::read(path).map_err(PyIOError::new_err)?;
            Index::restore(&bytes)
                .map(|index| Self(RwLock::new(index)))
                .map_err(PyValueError::new_err)
        })
    }
}

fn lock_error<T>(_: std::sync::PoisonError<T>) -> PyErr {
    PyRuntimeError::new_err("Index lock poisoned")
}

#[pyfunction]
fn chunk_text(
    py: Python<'_>,
    text: String,
    max_words: usize,
    overlap: usize,
) -> PyResult<Vec<String>> {
    if max_words == 0 || overlap >= max_words {
        return Err(PyValueError::new_err("Require 0 <= overlap < max_words"));
    }
    Ok(py.detach(|| cortex_core::chunk(&text, max_words, overlap)))
}

#[pyfunction]
fn fuse(py: Python<'_>, rankings: Vec<Vec<Hit>>, limit: usize) -> Vec<Hit> {
    py.detach(|| cortex_core::fuse(&rankings, limit))
}

#[pymodule]
fn cortex_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_class::<PyIndex>()?;
    module.add_function(wrap_pyfunction!(chunk_text, module)?)?;
    module.add_function(wrap_pyfunction!(fuse, module)?)?;
    Ok(())
}
