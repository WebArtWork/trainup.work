# TrainUp SEO images and design review — 2026-12-03

## SEO images

Generated with the ImageGen skill and built-in image_gen:
- 23 distinct nutrition-theory share covers, 1200 × 630 JPEG.
- Four dedicated covers replacing reused artwork for Nutrition, Nutrition Plans, Meal Plan and Food Store. App route metadata points to the new files.
- 13 food/supplement product illustrations, 1200 × 900 JPEG. Product data points to each local asset.

The asset audit covers 180 referenced page covers, 113 exercises with both female and male trainers, and all 59 products: 465 JPEG files. Public article metadata uses each article's own cover; private app routes retain noindex/nofollow. Prompt manifests are in tools/images, and tools/seo/theory-images.json now includes all 143 articles.

The production build prerendered 149 routes. The built-image audit verified all 144 theory/library pages' Open Graph and Twitter tags, canonical URLs, distinct JPEGs and published image bytes.

## Design review

Kept TrainUp's existing theme, components, app shell, warm surfaces, orange accents, typography, rounded borders and raised shadows. Better Design principles and review tools were used before and after the changes. No replacement design kit was installed.

Changes:
- Phone topbar shortcuts wrap onto a separate row, leaving the page title and date control readable. Logo and date navigation targets are at least 44px.
- Meal plan and product detail pages have one h1, with a generic context label in the topbar.
- Theory article headings use an app-scale size.
- Meal-plan day controls use native buttons with aria-pressed, rather than incomplete tab semantics.
- A failed meal save retains the user's draft and keeps the form open.
- Theory pages show loading and translated error/retry states instead of an unexplained blank area.
- Leading product images load with priority; offscreen catalog/cart images remain lazy.
- Product nutrition values align on phones even when a translated label wraps.

### Rendered evidence and interactions

The isolated browser preview runs actual components, routes, styles and shell, with realistic local service fixtures. It does not write to a live account. Captured widths: 390, 1440 and 1728px.

All 23 new nutrition articles were rendered at every width. Nutrition, plan library/detail, workout, theory library, food store, profile and equipment store/detail were captured again after fixes. Other representative routes include dashboard, workout run, training plan, history, exercise library/detail, connect, cart, landing and all legal/support pages. The route inventory is recorded in feature-map.json.

Browser regression checks passed: failed save preserves draft; retry saves and closes the form; water increases by 250ml; nutrition goal selection updates; all seven day controls are available and respond to keyboard activation; article read-more opens and closes; an interrupted article-body load shows an error and recovers with Retry.

### Better Design findings and disposition

check-comprehension passed the nutrition library introduction, daily summary, water panel, food catalog, article, load failure and add-meal form. Day selectors are navigation rather than seven competing primary actions; the form's five nutrition fields are its explicit purpose. These were resubmitted with their correct semantics. A minor title-only heuristic remains for day navigation, whose visible menu records and selected day provide context.

inspect-spacing completed measurements at all three widths for seven core screens and the final food/equipment product templates. It returned no critical findings, but did flag serious heuristic findings. Those results are retained in spacing-review-results.json; this is not a clean automated spacing pass. Screenshot and source review resolved the flagged categories:
- Intentional brand shadows and independent card radii: retained to preserve the established design.
- Icon/label baseline differences: Material Symbols are vertically centered glyphs; they are not prose baselines.
- Header, content and fixed bottom navigation insets: independent layout regions, not one stack of controls.
- Header painted over its own descendants: the header is the containing frosted background; screenshots show visible icon glyphs.
- Two-line library excerpts: deliberate line-clamped previews; full text is available on the article page.
- Meal checkbox geometry: each checkbox is nested in a full-width clickable label at least 44px high.
- Meal-plan caption gap: the daily-average caption intentionally belongs to the preceding statistics.
- Unequal previous/next title line counts: both links fill their grid cells and preserve complete titles.
- Nutrition typography: calories lead, with subordinate macro labels and secondary values; the screenshot retains a clear reading order. Product macro values are a factual four-column nutrition table, not four competing price callouts. A wrapped label that displaced its value was fixed with aligned label heights.

The initial narrow header title and duplicate h1 were real defects and were fixed. No serious screenshot-confirmed spacing defect was left in the reviewed states.

A larger upload batch was rate-limited by the measurement service. Geometry review completed for the seven core templates; the additional article routes were reviewed using local DOM snapshots and screenshots. Source structure review is applicable only where its rubric matches the screen; it does not grant visual approval.

### Validation and limits

223 existing tests passed across 14 test files. The production build and source/built asset checks passed. Final catalog evidence includes the newly generated food images.

This covers the stated fixture states and shared templates. Live sign-in, checkout submission, real-account permissions, all backend failure combinations and native iOS/Android behavior were not exercised. Existing concurrent content edits were preserved.


## Visual evidence

- [Nutrition at 390px](evidence/verified-nutrition-390.png)
- [New theory at 390px](evidence/verified-theory-under-eating-and-low-energy-availability-390.png)
- [Food catalog at 390px](evidence/products-final-store-food-390.png)
- [Product detail with aligned values](evidence/products-final-store-whey-protein-1kg-390.png)
- [New products, sheet 1](evidence/products-new-0.jpg) and [sheet 2](evidence/products-new-1.jpg)

The final product-label recheck completed at all three widths and returned zero ragged-text-row findings. Remaining serious flags concern the brand/card and nutrition-table heuristics described above.
