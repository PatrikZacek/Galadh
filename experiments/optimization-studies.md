# Other optimization studies

These short studies compared two versions of one part of the engine. They are not full campaigns. They cannot be added together, and none of them shows how a whole request changed.

<!-- data:studies -->
| Study and measure | Unit | Before | After |
|---|---:|---:|---:|
| O3: Database commands for progress of an existing change | commands | 3 | 1 |
| O3: Database commands for a reverse lookup of 51 keys | commands | 51 | 1 |
| O4: Payload sent through the backend, one cold and three repeated runs | bytes | 109,491,190 | 43,910,378 |
| O5: Cache lookups in a repeated run | commands | 9 | 5 |
| O5: Stored files read while binding inputs in a repeated run | reads | 388 | 11 |
| O5: Bytes hashed while binding inputs in a repeated run | bytes | 21,111,896 | 212,078 |
<!-- /data -->

Other studies reported medians of a few pairs with effects in both directions. Their rows are not published here, so this page makes no claim from them.

**Data.** [optimization-studies.json](../results/optimization-studies.json)
