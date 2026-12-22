[![Competition](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![Rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/coffteaaa03/fastest-phone-normalizer/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![Reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/coffteaaa03/fastest-phone-normalizer/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

# Fastest Phone Normalizer

Entry for the make.fun bounty
[u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984).

## How it works

`main.ts` (Node.js 22, built-in modules only) imports `run.mjs`, which reads
the single `.in` file from the input directory (`MAKEFUN_INPUT_DIR`, default
`/input`) and writes the matching `.out` file to the output directory
(`MAKEFUN_OUTPUT_DIR`, default `/output`). Keeping the program in an `.mjs`
file avoids paying TypeScript type-stripping on the whole program at every
start; the rules note the reference entry is kept the same way.

Each input line is one messy international phone number. The program makes a
single pass over the input bytes: per line it collects the digits into a
small reused array, drops a valid extension tail (`x`, `ext`, `ext.`,
`extension` or `#`, then 1 to 6 digits), ignores noise (spaces, tabs,
hyphens, dots, slashes, brackets), and rejects anything else. It then reads
the prefix in the rules' order — `+`, `00`, `011`, a lone trunk `0` (invalid),
ten digits beginning 2 to 9 (a North American number), or a bare calling
code — looks the calling code up in packed tables built from the 46-code
table in the rules, drops one trunk `0` where the country has one, and checks
the national number's length and first digit (Italy keeps its leading `0`).
Answers are written into one preallocated output buffer, one E.164 line or
`INVALID` per input line, in order.
