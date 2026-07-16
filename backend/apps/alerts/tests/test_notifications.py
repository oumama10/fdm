import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.alerts.models import Notification, NotificationNiveau, NotificationType
from apps.users.models import Role, Utilisateur


def _make_user(email, role_name="gestionnaire_magasin"):
    role, _ = Role.objects.get_or_create(nom_role=role_name)
    return Utilisateur.objects.create_user(
        email=email,
        password="testpass",
        nom_complet="Notif Test User",
        id_role=role,
    )


def _make_notif(user, message="Test notification", lu=False):
    return Notification.objects.create(
        destinataire=user,
        type=NotificationType.DEMANDE_SOUMISE,
        niveau=NotificationNiveau.INFO,
        message=message,
        lu=lu,
    )


@pytest.mark.django_db
class TestNotificationVisibility:
    def test_user_sees_only_own_notifications(self):
        u1 = _make_user("notif_u1@test.com")
        u2 = _make_user("notif_u2@test.com", "chef_service")
        _make_notif(u1, "For user1")
        _make_notif(u2, "For user2")

        client = APIClient()
        client.force_authenticate(user=u1)
        resp = client.get("/api/alerts/notifications/")
        assert resp.status_code == status.HTTP_200_OK
        assert len(resp.data) == 1
        assert resp.data[0]["message"] == "For user1"

    def test_empty_list_for_new_user(self):
        user = _make_user("empty@test.com")
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.get("/api/alerts/notifications/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data == []

    def test_unauthenticated_returns_401(self):
        client = APIClient()
        resp = client.get("/api/alerts/notifications/")
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
class TestUnreadCount:
    def test_counts_only_unread(self):
        user = _make_user("count@test.com")
        _make_notif(user, "Unread 1", lu=False)
        _make_notif(user, "Unread 2", lu=False)
        _make_notif(user, "Already read", lu=True)

        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.get("/api/alerts/notifications/unread-count/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["count"] == 2

    def test_zero_when_all_read(self):
        user = _make_user("allread@test.com")
        _make_notif(user, "Read", lu=True)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.get("/api/alerts/notifications/unread-count/")
        assert resp.data["count"] == 0


@pytest.mark.django_db
class TestMarkAsRead:
    def test_mark_single_notification_as_read(self):
        user = _make_user("markread@test.com")
        notif = _make_notif(user, lu=False)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.patch(f"/api/alerts/notifications/{notif.pk}/lu/")
        assert resp.status_code == status.HTTP_200_OK
        notif.refresh_from_db()
        assert notif.lu is True

    def test_cannot_mark_other_users_notification(self):
        u1 = _make_user("own@test.com")
        u2 = _make_user("other@test.com", "chef_service")
        notif = _make_notif(u2, lu=False)
        client = APIClient()
        client.force_authenticate(user=u1)
        resp = client.patch(f"/api/alerts/notifications/{notif.pk}/lu/")
        # Should be 404 (not found for this user) not 200
        assert resp.status_code == status.HTTP_404_NOT_FOUND
        notif.refresh_from_db()
        assert notif.lu is False

    def test_mark_all_as_read(self):
        user = _make_user("markall@test.com")
        _make_notif(user, "N1", lu=False)
        _make_notif(user, "N2", lu=False)
        _make_notif(user, "N3", lu=False)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.patch("/api/alerts/notifications/mark-all-lu/")
        assert resp.status_code == status.HTTP_200_OK
        assert Notification.objects.filter(destinataire=user, lu=False).count() == 0
