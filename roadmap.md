# Current work
- [x] Diagnosed group SMS: 59 insufficient-balance rejections, 54 unknown outcomes. Deployed clear history warnings and stop-on-credit-rejection; 12 tests and signed-in history checks passed without sending SMS.
- [ ] Actual SMS delivery waits on NextSMS balance top-up and review of its delivery reports; no automatic retry of the 54 unknown outcomes.
- [x] Summit inside TIMS: create, edit, close/open, name-confirmed delete, capacity-safe registration, participant list and CSV export.
- [x] Super Admin SMS: Union/Conference selection, recipient preview, confirmation, Halotel sender routing and persisted delivery history; handler deployed.
- [x] Compile checks, 14 unit tests, signed-out route protection and unauthenticated SMS rejection passed.
- [ ] Signed-in Summit and SMS screens need verification after the user signs in; test-account creation was declined. No real SMS was sent.
