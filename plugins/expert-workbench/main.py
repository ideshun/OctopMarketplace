"""Sidebar app plugin for the expert workbench."""

from __future__ import annotations

from octop_harness.plugins import PluginContext


def setup(ctx: PluginContext) -> None:
    """This plugin only contributes a sidebar app; it registers no agent tools."""
    _ = ctx
