/** The five screen widths every view is reviewed at: small phone, tablet, laptop, desktop and a very wide monitor. */
export const REVIEW_WIDTHS = [360, 768, 1280, 1440, 2560] as const;

/** The height used with every review width. Tall enough to see a full first screen on the widest monitor. */
export const REVIEW_HEIGHT = 900;

/** The narrowest width a page must still reflow to without sideways scrolling (WCAG 1.4.10), in pixels. */
export const MIN_REFLOW_WIDTH = 320;

/** The smallest height and width for a button or field, in pixels. */
export const MIN_TARGET_SIZE = 44;

/** The text size used to check that a page copes with people enlarging their text. */
export const ZOOMED_TEXT_SIZE = "200%";

/** The small phone width, the first review width. */
export const PHONE_WIDTH = REVIEW_WIDTHS[0];

/** The laptop width, the third review width. */
export const LAPTOP_WIDTH = REVIEW_WIDTHS[2];
