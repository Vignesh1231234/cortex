use cortex_core::Index;
use criterion::{criterion_group, criterion_main, Criterion};
use std::hint::black_box;

fn search(c: &mut Criterion) {
    let mut index = Index::default();
    for i in 0..10_000 {
        index.add_document(
            i.to_string(),
            &format!(
                "knowledge retrieval searchable reference article {i} topic{}",
                i % 100
            ),
            None,
        );
    }
    c.bench_function("bm25/10000/top10", |b| {
        b.iter(|| index.search(black_box("topic42 retrieval"), 10))
    });
}
criterion_group!(benches, search);
criterion_main!(benches);
