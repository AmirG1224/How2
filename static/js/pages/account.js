import { S, esc, field, icon } from "../core.js";

export function loginPage(signup = false, admin = false) {
  return (
    `<div class="layout">` +
    `<form class="auth panel" id="auth-form" data-mode="${signup ? "signup" : "login"}" data-admin="${admin}">` +
    `<span class="eyebrow">${admin ? "HOW2 ADMIN" : "YOUR NEXT CHAPTER"}</span>` +
    `<h1>${signup ? "A little more independent." : admin ? "Welcome back, admin." : "Good to see you."}</h1>` +
    `<p class="muted">${signup ? "Create a free account to save lessons and track your learning." : admin ? "Sign in with your individual administrator account." : "Pick up right where you left off."}</p>${signup ? field("First name or nickname", "name", "text", "", 'required autocomplete="given-name" maxlength="80"') : ""}${field("Email", "email", "email", "", 'required autocomplete="email" maxlength="254"')}${field("Password", "password", "password", "", 'required autocomplete="' + (signup ? "new-password" : "current-password") + '" ' + (signup ? 'minlength="12"' : ""))}${signup ? '<p class="muted">Use at least 12 characters. We only ask for what your account needs. By signing up, you agree to our <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.</p>' : ""}<div class="form-error" role="alert">` +
    `</div>` +
    `<button class="button" type="submit">${signup ? "Create account" : "Sign in"} ${icon("arrow")}</button>` +
    `<p class="muted" style="margin-top:18px">${signup ? 'Already have an account? <a href="/login">Sign in</a>' : admin ? "Need access or a password reset? Contact the environment owner." : 'New here? <a href="/signup">Create a free account</a>'}</p>${!signup ? '<a class="text-link" href="/help">Forgot your password?</a>' : ""}</form>` +
    `</div>`
  );
}

export function onboarding() {
  return (
    `<div class="layout"><form id="onboarding-form" class="auth panel">` +
    `<span class="eyebrow">START WITH WHAT MATTERS</span><h1>What's your next chapter?</h1>` +
    `<p class="muted">Entirely optional. Explore first, or choose a starting point. No exact birth date needed.</p>` +
    `<label class="field">Age group (optional)<select name="age">` +
    `<option value="">Prefer not to say</option><option>13–17</option><option>18–25</option>` +
    `<option>26+</option></select></label>` +
    `<label class="field">What would you like to learn?<select name="interest">${S.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>` +
    `</label><label class="field">Your current goal<select name="goal">` +
    `<option>Feel more independent</option><option>Manage my first paycheck</option>` +
    `<option>Move into my own place</option><option>Find my first job</option></select></label>` +
    `<label class="field">How do you like to learn?<select name="format">` +
    `<option>Written guides</option><option>Quizzes</option><option>Checklists</option>` +
    `</select></label>` +
    `<button class="button" type="submit">Find my starting point ${icon("arrow")}</button><p>` +
    `<a class="text-link" href="/learn">I'll explore on my own</a></p></form></div>`
  );
}

export function profilePage() {
  if (!S.user) return loginPage();
  return (
    `<div class="layout"><div class="auth panel"><h1>Your account</h1>` +
    `<p class="muted">${esc(S.user.email)} · ${esc(S.user.role)}</p>` +
    `<form id="profile-form">${field("Display name", "name", "text", S.user.name, 'required maxlength="80"')}<button class="button">Save profile</button>` +
    `</form><hr><form id="password-form">` +
    `<h3>Change password</h3>${field("Current password", "current_password", "password", "", 'required autocomplete="current-password"')}${field("New password", "password", "password", "", 'required minlength="12" autocomplete="new-password"')}<button class="secondary">Update password</button>` +
    `</form><p><a class="text-link" href="/onboarding">Learning interests and goals ↗</a></p>` +
    `<div class="flex"><button class="secondary" data-logout>Sign out</button>` +
    `<button class="secondary" data-delete-account>Delete account</button></div></div></div>`
  );
}

export function feedbackPage() {
  const params = new URLSearchParams(location.search);
  return (
    `<div class="layout"><form class="auth panel" id="feedback-form">` +
    `<span class="eyebrow">HELP SHAPE HOW2</span><h1>What should we know?</h1>` +
    `<p class="muted">Suggest a lesson, report an error, or share an idea. Please don't include private or financial information.</p>` +
    `<label class="field">Type<select name="type">${["Lesson request", "Error report", "Feature request", "General feedback"].map((t) => `<option ${params.get("type") === t ? "selected" : ""}>${t}</option>`).join("")}</select>` +
    `</label>` +
    `<label class="field">Message<textarea name="message" required minlength="10" maxlength="4000">` +
    `</textarea></label>` +
    `<input name="lesson_id" type="hidden" value="${esc(params.get("lesson") || "")}">` +
    `<button class="button" type="submit">Send feedback ${icon("arrow")}</button>` +
    `<div class="form-error" role="alert"></div></form></div>`
  );
}
