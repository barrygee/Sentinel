"""Choosing the main app's components from SENTINEL_MODE and SENTINEL_COMPONENTS (sentinel_app.components)."""

from __future__ import annotations

import pytest
from backend.config import Settings

from sentinel_app.components import (
    ALL_COMPONENTS,
    COMPONENTS_ALLOWED_BY_MODE,
    UnknownComponentError,
    components_from_settings,
    keep_selected,
    parse_component_list,
    select_components,
)


class TestAllComponents:
    def test_names_every_part_besides_core_by_its_service_id(self):
        assert ALL_COMPONENTS == {"air", "space", "sea", "comms", "sdr", "radio", "docs", "sdr-manager-remote"}

    def test_every_mode_settings_accepts_has_an_allowed_set(self):
        # A mode Settings accepts but this table lacks would crash at startup with a KeyError.
        accepted_modes = set(Settings.model_fields["sentinel_mode"].annotation.__args__)
        assert set(COMPONENTS_ALLOWED_BY_MODE) == accepted_modes

    def test_no_mode_allows_an_unknown_component(self):
        for allowed_components in COMPONENTS_ALLOWED_BY_MODE.values():
            assert allowed_components <= ALL_COMPONENTS


class TestParseComponentList:
    @pytest.mark.parametrize("component_list", ["", "   ", ",", " , ,"])
    def test_an_empty_value_means_no_limit(self, component_list):
        assert parse_component_list(component_list) is None

    def test_reads_comma_separated_ids(self):
        assert parse_component_list("air,sea") == {"air", "sea"}

    def test_trims_lower_cases_and_skips_empty_entries(self):
        assert parse_component_list(" AIR , Sdr-Manager-Remote,,docs, ") == {"air", "sdr-manager-remote", "docs"}

    def test_core_alone_means_no_components(self):
        assert parse_component_list("core") == frozenset()

    def test_core_beside_components_is_dropped(self):
        assert parse_component_list("core,space") == {"space"}

    @pytest.mark.parametrize("component_list", ["space,land", "space, LAND ", "land,comms,space"])
    def test_a_renamed_components_old_id_selects_the_current_one(self, component_list):
        assert parse_component_list(component_list) == {"space", "comms"}

    def test_an_unknown_id_fails_naming_it_and_the_known_ones(self):
        with pytest.raises(UnknownComponentError) as raised:
            parse_component_list("air,radar,zz")

        message = str(raised.value)
        assert "radar, zz;" in message
        assert "known: air, comms, core, docs, radio, sdr, sdr-manager-remote, sea, space" in message

    def test_an_unknown_id_fails_even_beside_known_ones(self):
        with pytest.raises(UnknownComponentError):
            parse_component_list("space,sdr_manager_remote")

    def test_the_error_is_a_value_error(self):
        assert issubclass(UnknownComponentError, ValueError)


class TestSelectComponents:
    def test_full_mode_with_no_list_runs_everything(self):
        assert select_components("full", "") == ALL_COMPONENTS

    def test_full_mode_runs_only_the_listed_components(self):
        assert select_components("full", "sdr,docs") == {"sdr", "docs"}

    def test_full_mode_with_core_runs_no_component(self):
        assert select_components("full", "core") == frozenset()

    def test_sdr_manager_only_mode_with_no_list_runs_only_the_docs(self):
        assert select_components("sdr-manager-local-only", "") == {"docs"}

    def test_sdr_manager_only_mode_drops_listed_components_it_does_not_allow(self):
        assert select_components("sdr-manager-local-only", "air,space,docs") == {"docs"}

    def test_sdr_manager_only_mode_can_switch_the_docs_off(self):
        assert select_components("sdr-manager-local-only", "air") == frozenset()

    def test_an_unknown_id_fails_in_any_mode(self):
        with pytest.raises(UnknownComponentError):
            select_components("sdr-manager-local-only", "radar")


class TestComponentsFromSettings:
    def test_defaults_to_every_component(self, monkeypatch):
        monkeypatch.delenv("SENTINEL_MODE", raising=False)
        monkeypatch.delenv("SENTINEL_COMPONENTS", raising=False)

        assert components_from_settings(Settings(_env_file=None)) == ALL_COMPONENTS

    def test_reads_both_settings_from_the_environment(self, monkeypatch):
        monkeypatch.setenv("SENTINEL_MODE", "full")
        monkeypatch.setenv("SENTINEL_COMPONENTS", "space,comms")

        assert components_from_settings(Settings(_env_file=None)) == {"space", "comms"}

    def test_the_mode_narrows_the_environments_list(self, monkeypatch):
        monkeypatch.setenv("SENTINEL_MODE", "sdr-manager-local-only")
        monkeypatch.setenv("SENTINEL_COMPONENTS", "docs,sdr")

        assert components_from_settings(Settings(_env_file=None)) == {"docs"}


class TestKeepSelected:
    TAGGED_PARTS = (
        (None, "core-first"),
        ("air", "air-part"),
        ("sdr", "sdr-part"),
        (None, "core-middle"),
        ("air", "air-second-part"),
        ("docs", "docs-part"),
    )

    def test_keeps_core_parts_and_the_selected_components_parts_in_order(self):
        assert keep_selected(self.TAGGED_PARTS, frozenset({"air"})) == [
            "core-first",
            "air-part",
            "core-middle",
            "air-second-part",
        ]

    def test_keeps_only_core_parts_when_nothing_is_selected(self):
        assert keep_selected(self.TAGGED_PARTS, frozenset()) == ["core-first", "core-middle"]

    def test_keeps_everything_when_every_component_is_selected(self):
        assert keep_selected(self.TAGGED_PARTS, frozenset({"air", "sdr", "docs"})) == [
            part for _component_id, part in self.TAGGED_PARTS
        ]

    def test_accepts_any_iterable_and_an_empty_one(self):
        assert keep_selected(iter(self.TAGGED_PARTS[:2]), frozenset({"air"})) == ["core-first", "air-part"]
        assert keep_selected((), ALL_COMPONENTS) == []
