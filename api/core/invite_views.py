"""
Password-set view for admin invite flow.

GET  /api/admin/set-password/?token=<uuid>  — render the form
POST /api/admin/set-password/?token=<uuid>  — set password, mark used, redirect
"""

from django.contrib.auth import get_user_model, login
from django.db.models import Q
from django.http import HttpRequest, HttpResponse, HttpResponseBadRequest
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404, redirect
from django.views.decorators.http import require_http_methods

from core.models import AdminInvitation, UserProfile

User = get_user_model()

_FORM_HTML = """<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>Définir votre mot de passe — RestAssured</title>
<style>
  body{{font-family:system-ui,sans-serif;max-width:420px;margin:80px auto;padding:0 20px;color:#0f1a0a}}
  h1{{font-size:1.4rem;margin-bottom:.5rem}}
  p{{color:#64748b;font-size:.875rem;margin-bottom:1.5rem}}
  input{{display:block;width:100%;padding:.65rem .75rem;border:1px solid #c4a050;border-radius:4px;
         font-size:.875rem;margin-bottom:1rem;box-sizing:border-box}}
  button{{background:#c4a050;color:#0f1a0a;border:none;padding:.75rem 1.5rem;
           border-radius:4px;font-weight:700;cursor:pointer;font-size:.875rem}}
  .err{{color:#dc2626;font-size:.8rem;margin-bottom:1rem}}
</style></head>
<body>
<h1>Définir votre mot de passe</h1>
<p>Vous configurez votre accès administrateur RestAssured pour {email}.</p>
{error}
<form method="post">
  <input type="hidden" name="csrfmiddlewaretoken" value="{csrf}">
  <input type="hidden" name="token" value="{token}">
  <label for="pw" style="font-size:.8rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em">Mot de passe</label>
  <input id="pw" type="password" name="password" minlength="12" required autocomplete="new-password">
  <label for="pw2" style="font-size:.8rem;font-weight:600;text-transform:uppercase;letter-spacing:.05em">Confirmation</label>
  <input id="pw2" type="password" name="password2" minlength="12" required autocomplete="new-password">
  <button type="submit">Confirmer et accéder</button>
</form>
</body></html>"""


def _render_form(request: HttpRequest, email: str, token: str, error: str = "") -> HttpResponse:
    """Render the set-password form with a CSRF token embedded.

    get_token(request) both returns the token value and ensures the CSRF
    cookie is set on the response, so the subsequent POST passes
    CsrfViewMiddleware. This view is never @csrf_exempt — it is an auth
    endpoint.
    """
    return HttpResponse(
        _FORM_HTML.format(email=email, token=token, error=error, csrf=get_token(request))
    )


@require_http_methods(["GET", "POST"])
def set_password_view(request: HttpRequest) -> HttpResponse:
    token = request.GET.get("token") or request.POST.get("token", "")
    invitation = get_object_or_404(AdminInvitation, token=token)

    if not invitation.is_valid():
        return HttpResponseBadRequest(
            "Ce lien d'invitation a expiré ou a déjà été utilisé. "
            "Demandez une nouvelle invitation à l'administrateur RestAssured."
        )

    if request.method == "GET":
        return _render_form(request, invitation.email, token)

    # POST — validate and set password
    password = request.POST.get("password", "")
    password2 = request.POST.get("password2", "")

    if len(password) < 12:
        error = '<p class="err">Le mot de passe doit contenir au moins 12 caractères.</p>'
        return _render_form(request, invitation.email, token, error)

    if password != password2:
        error = '<p class="err">Les mots de passe ne correspondent pas.</p>'
        return _render_form(request, invitation.email, token, error)

    # Refuse to provision over an existing account. Overwriting set_password()
    # and is_staff on a pre-existing user (e.g. a FAMILY_USER) would hijack it.
    # Checking both fields also avoids the MultipleObjectsReturned a non-unique
    # email lookup can raise, and the IntegrityError a unique-username collision
    # would raise on create().
    if User.objects.filter(Q(username=invitation.email) | Q(email=invitation.email)).exists():
        return HttpResponseBadRequest(
            "Un compte existe déjà pour cette adresse. "
            "Demandez à un superuser de migrer le compte via le shell."
        )

    user = User.objects.create(
        username=invitation.email,
        email=invitation.email,
        is_staff=True,
    )
    user.set_password(password)
    user.save()

    # Ensure UserProfile with ADMIN_STAFF role exists
    UserProfile.objects.get_or_create(
        user=user,
        defaults={"role": UserProfile.Role.ADMIN_STAFF},
    )

    # Mark invite consumed
    invitation.used = True
    invitation.save(update_fields=["used"])

    # Log the user in and redirect to Django admin
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return redirect("/admin/")
