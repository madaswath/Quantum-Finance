from app.services.nav_licensing import NavLicensingError, NavRights, assert_nav_refresh_allowed
import pytest


def _rights(name: str, **overrides) -> NavRights:
    values = dict(
        provider_name=name,
        commercial_display=True,
        persistent_storage=True,
        historical_retention=True,
        redistribution=True,
        rights_reference="contract-1",
    )
    values.update(overrides)
    return NavRights(**values)


@pytest.mark.parametrize("name", ["Tigzig", "mfapi.in", "AMFI", "amfiindia"])
def test_public_nav_feeds_stay_prohibited(name: str):
    with pytest.raises(NavLicensingError):
        assert_nav_refresh_allowed(_rights(name))


def test_refresh_stays_off_without_written_rights():
    with pytest.raises(NavLicensingError):
        assert_nav_refresh_allowed(_rights("Licensed Vendor", rights_reference=""))


def test_named_provider_can_pass_only_with_every_right():
    assert_nav_refresh_allowed(_rights("Licensed Vendor"))
