# O2: memory allocated while handling files

**Question.** How much managed memory does the engine allocate when it reads, checks and stores files?

**Setup.** A separate test of storage operations with files of 1 MiB and 16 MiB. Each value is the sum of five repetitions after a warmup. Inputs and results of both versions were the same.

## Result

<!-- data:allocations -->
| Operation | File size | Before (bytes) | After (bytes) |
|---|---:|---:|---:|
| manifest-verification | 1 MiB | 10,539,360 | 44,368 |
| has-verified | 1 MiB | 5,262,888 | 78,480 |
| existing-publication | 1 MiB | 5,267,008 | 82,480 |
| materialization | 1 MiB | 10,577,912 | 81,272 |
| retained-read-control (control) | 1 MiB | 5,261,440 | 5,262,736 |
| upload-body-pipeline | 1 MiB | 15,242,616 | 427,408 |
| manifest-verification | 16 MiB | 167,818,576 | 112,544 |
| has-verified | 16 MiB | 83,898,352 | 78,480 |
| existing-publication | 16 MiB | 83,902,584 | 82,480 |
| materialization | 16 MiB | 167,853,680 | 79,728 |
| retained-read-control (control) | 16 MiB | 83,896,296 | 83,905,456 |
| upload-body-pipeline | 16 MiB | 251,305,152 | 426,600 |
<!-- /data -->

The control, `retained-read-control`, returns the whole file in memory by design. It was not optimized and it did not change.

## Limits

- Allocated bytes are a running total. They are not peak memory.
- The test leaves out the network, the database and the validators. It says nothing about the time of a whole request.
- Some individual operations took longer after the change. The elapsed times are in the data file.

**Data.** [allocations.json](../results/allocations.json)
