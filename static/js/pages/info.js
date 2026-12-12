import { esc, icon } from "../core.js";

export const info = {
  about: [
    "A little know-how changes everything.",
    "How2 helps you learn everyday skills that can make life feel more manageable. Start with a practical guide, try a tool, and build confidence at your own pace. Our initial lessons include reference links and clear review status. They have not been expert-reviewed.",
  ],
  privacy: [
    "Your learning is personal.",
    "This development version stores account email, display name, password hashes, saved lessons, progress, and optional learning preferences in its local database. Session cookies keep you signed in. We do not use advertising trackers or connect to bank accounts. Administrators can manage content and account roles; learning activity is accessed through your own account. Avoid submitting sensitive information in feedback. You can delete your account from your profile. Database backups require a separate retention policy before production use.",
  ],
  terms: [
    "A guide, not a guarantee.",
    "How2 provides general educational information. It is not personalized financial, legal, medical, insurance, or repair advice. Rules vary by location and circumstances. Read original references and consult qualified professionals where needed. Do not attempt unsafe repairs. This is an early development version; production terms and policies need owner review before public launch.",
  ],
  help: [
    "A little help getting started.",
    "Explore public lessons without an account. Sign up to bookmark lessons and record progress. Completion is always your choice. Use Tools for budget and savings calculations. For a password reset, contact the environment operator, who can reset an account using the secure reset-password command. Email-based recovery is not configured in this development version.",
  ],
  contact: [
    "We’re listening.",
    "Use the feedback form for questions, lesson ideas, and issues. Submissions are available to the administrators in the Feedback dashboard. No public support email has been configured.",
  ],
};

export function infoPage(k) {
  return (
    `<div class="layout"><article class="reader"><span class="eyebrow">HOW2 / ${esc(k)}</span>` +
    `<h1>${info[k][0]}</h1><div class="reader-body"><p>${info[k][1]}</p>` +
    `<a class="button" href="/suggest">Send feedback ${icon("arrow")}</a></div></article></div>`
  );
}

export function notFound() {
  return '<div class="layout"><div class="empty"><h1>That page isn’t here.</h1><p>It may be unpublished, or the link may have changed.</p><a class="button" href="/learn">Explore lessons</a></div></div>';
}
