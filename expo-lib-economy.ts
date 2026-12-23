// The Hollow — display-only economy numbers (DESIGN.md section 2). The server is what
// charges, pays and scores; these keep the phone's labels in step with the server's math.
// Copied from DESIGN.md; change both places together.

export const DESCENT_COST = 150;
export const WIN_BASE_GILMMER = 20;
export const LOSS_GILMMER = 6;
export const DAILY_GILMMER = 20;

/** The speed-bonus par: 8:00. Finish under it and the bonus climbs toward 10. */
export const PAR_SECONDS = 480;

/** One Lantern Oil burns this much scored time. */
export const OIL_SECONDS = 30;
