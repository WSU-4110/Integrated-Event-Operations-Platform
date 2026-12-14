# Control flow graph: `validateEventUpdate`

Coverage counted by hand for one function with a branch and a loop (Presentation 4 workbook, Testing tab, section 6).

- **Function:** `validateEventUpdate(current, input)` in [`artifacts/api-server/src/lib/eventConfig.ts`](../../artifacts/api-server/src/lib/eventConfig.ts) (FR-18, PR #103)
- **Tests:** `describe("validateEventUpdate")` in [`artifacts/api-server/test/eventConfig.test.mjs`](../../artifacts/api-server/test/eventConfig.test.mjs)

## The code, by basic block

```ts
const body = (input && typeof input === "object" && !Array.isArray(input) ? input : {})  // 1, 2, 3
if ("id" in body && body.id !== current.id)                                              // 4
  return { ok: false, errors: ["The event ID can't be changed."] };                      // 5
const changes = EDITABLE_FIELDS.filter((field) => field in body);
if (changes.length === 0)                                                                // 6
  return { ok: false, errors: ["Send at least one field to change."] };                  // 7
const merged = { ...current, startsAt: ..., endsAt: ... };                               // 8
for (const field of changes)                                                             // 9
  merged[field] = body[field];                                                           // 10
return validateEventConfig(merged);                                                      // 11
```

## The graph

```mermaid
flowchart TD
    N1{"1 input is a non-array object?"}
    N2["2 body = input"]
    N3["3 body = {}"]
    N4{"4 id sent and different?"}
    N5["5 return ID error"]
    N6{"6 no known fields?"}
    N7["7 return 'send at least one field'"]
    N8["8 merged = current"]
    N9{"9 another field?"}
    N10["10 copy field into merged"]
    N11["11 return validateEventConfig(merged)"]
    N12(("12 exit"))
    N1 -- yes --> N2
    N1 -- no --> N3
    N2 --> N4
    N3 --> N4
    N4 -- yes --> N5
    N4 -- no --> N6
    N6 -- yes --> N7
    N6 -- no --> N8
    N8 --> N9
    N9 -- yes --> N10
    N10 --> N9
    N9 -- no --> N11
    N5 --> N12
    N7 --> N12
    N11 --> N12
```

**12 nodes, 15 edges.** Cyclomatic complexity = 15 − 12 + 2 = **5**, which matches 4 decisions (nodes 1, 4, 6, 9) + 1.

## Which test takes which path

| Test | Path |
| --- | --- |
| changes only the fields sent and keeps the rest (`name`, `discordRoleId`) | 1→2→4→6→8→9→10→9→10→9→11→12 (loop twice) |
| can still just open or close registration (`registrationOpen`) | 1→2→4→6→8→9→10→9→11→12 (loop once) |
| refuses to change the event ID (`id: "builderwars-2028"`) | 1→2→4→5→12 |
| needs at least one field it knows (`null`) | 1→3→4→6→7→12 |
| needs at least one field it knows (`{}`) | 1→2→4→6→7→12 |

- **Node coverage:** 12 of 12.
- **Edge coverage:** 15 of 15.
- **Condition missed:** node 1 has three conditions. No test sends an array (`[]`), so the `Array.isArray` half is never the reason for edge 1→3. `validateEventUpdate(saved, [])` would cover it.
- **The loop:** zero iterations is impossible, because node 6 returns first when there are no fields (the `{}` test). Once: `{ registrationOpen: true }`. Twice: `{ name, discordRoleId }`.
- **Coverage is a floor:** every line runs for `{ registrationOpen: false }`, but this unit test only checks the flag is stored. FR-18's real requirement, that new sign-ups are then refused, is checked by the system test "closed registration blocks new sign-ups but lets the waitlist finish" in `test/events.mjs`.
