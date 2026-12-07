# Harbour fix — independent review

Scope: the new collision, berth, manoeuvre and crew-recovery modules; their actual
main-loop integration; the drawn hull/capsule correction and resulting boarding
spacing correction. Existing unrelated V2 changes were outside this review.

The independent reviewer found two material issues in the initial implementation:

1. Fixed-port generation and local searches ran synchronously during animation.
   Cold generation took 2.2–3.3 seconds in difficult port/hull combinations;
   two valid Batavia approaches took 1.4–1.8 seconds. A live brig approach also
   exposed an unbounded-feeling frame stall.
2. Q could lower the anchor during recovery or departure while the crew planner
   continued moving the ship. A direct reproduction moved 0.75 metres with the
   anchor flag still set.

Both findings changed the implementation. Fixed berths are now generated data
checked by byte-for-byte regeneration. The local planner tries cheap connectors
before one search with at most 512 collision checks. Q is rejected with an
explanation while crew recovery or departure owns the ship; the coordinator also
enforces the raised-anchor state during movement.

The single targeted rereview passed. Its fresh focused verification measured
all 231 lookups at 0.63 ms combined and the two reproduced Batavia requests at
0.92 and 1.11 ms (one and three collision checks). The reviewer also checked all
198 adjacent hull-upgrade/port combinations for safe castoff or automatic
recovery, and the corrected boarding dependency passed all 24 pursuit cases.
These are measured local results, not universal hardware timings.

No remaining release-blocking source finding was reported. Browser behaviour
and visual inspection remained separate root-owned checks; the reviewer did not
claim that geometry tests established visual quality or enjoyment.

The subsequent live quay-centre fixture found a separate planner/guard mismatch.
A decreasing total contact score could still increase one contact component;
requiring each component to improve every frame then trapped a hull already
inside the quay/jetty intersection. The final recovery uses a fixed initial
overlap envelope, shared by planner and live guard: no initially clear component
may become blocked, no component may exceed its initial overlap, and the endpoint
must be fully clear. Normal movement has no overlap allowance. The focused
regression executes the real quay escape frame by frame; its runtime fixture
clears in 21.9 active seconds. This refinement was driven by failed live evidence,
not treated as proof supplied by the earlier review.
