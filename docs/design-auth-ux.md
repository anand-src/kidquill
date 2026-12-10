## UI Pro Max Search Results
**Domain:** ux | **Query:** OTP verification authentication onboarding accessibility form errors mobile
**Source:** ux-guidelines.csv | **Found:** 3 results

### Result 1
- **Category:** Security / Accessibility
- **Issue:** Accessible Authentication (Minimum)
- **Platform:** All
- **Description:** WCAG 2.2 AA says authentication must not depend only on a cognitive function test unless an exception applies
- **Do:** Allow password managers and paste; offer passkeys OAuth or another non-cognitive method
- **Don't:** Block paste or require manual OTP transcription with no alternative
- **Code Example Good:** autocomplete="current-password" and paste allowed
- **Code Example Bad:** onpaste preventDefault
- **Severity:** Critical

### Result 2
- **Category:** Accessibility
- **Issue:** Form Labels
- **Platform:** All
- **Description:** Inputs must have associated labels
- **Do:** Use label with for attribute or wrap input
- **Don't:** Placeholder-only inputs
- **Code Example Good:** <label for='email'>
- **Code Example Bad:** placeholder='Email' only
- **Severity:** High

### Result 3
- **Category:** Onboarding
- **Issue:** User Freedom
- **Platform:** All
- **Description:** Users should be able to skip tutorials
- **Do:** Provide Skip and Back buttons
- **Don't:** Force linear unskippable tour
- **Code Example Good:** Skip Tutorial button
- **Code Example Bad:** Locked overlay until finished
- **Severity:** Medium

