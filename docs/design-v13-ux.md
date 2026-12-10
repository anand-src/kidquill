## UI Pro Max Search Results
**Domain:** ux | **Query:** accessible icon buttons typography navigation dropdown contrast
**Source:** ux-guidelines.csv | **Found:** 3 results

### Result 1
- **Category:** Typography
- **Issue:** Contrast Readability
- **Platform:** All
- **Description:** Body text needs good contrast
- **Do:** Use darker text on light backgrounds
- **Don't:** Gray text on gray background
- **Code Example Good:** text-gray-900 on white
- **Code Example Bad:** text-gray-400 on gray-100
- **Severity:** High

### Result 2
- **Category:** Forms
- **Issue:** Submit Button Not Pre-Disabled
- **Platform:** All
- **Description:** A submit button disabled until the form is valid hides what is missing, and disabled buttons have poor contrast
- **Do:** Keep submit enabled and validate on click so the errors show what to fix; disable it only while the request is in flight, with a spinner, and send an idempotency key so a double click creates one record
- **Don't:** Disable submit until every field passes, or leave it clickable with no in-flight guard
- **Code Example Good:** <button type="submit" disabled={isSubmitting}>{isSubmitting ? 'SavingΓÇª' : 'Save'}</button>
- **Code Example Bad:** <button type="submit" disabled={!isValid}>Save</button>
- **Severity:** Medium

### Result 3
- **Category:** Navigation
- **Issue:** Sticky Navigation
- **Platform:** Web
- **Description:** Fixed nav should not obscure content
- **Do:** Add padding-top to body equal to nav height
- **Don't:** Let nav overlap first section content
- **Code Example Good:** pt-20 (if nav is h-20)
- **Code Example Bad:** No padding compensation
- **Severity:** Medium

