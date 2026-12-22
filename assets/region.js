/* The region the pages show: written from regions/sao-paulo.yml by scripts/regions/build_portal.sh. */
window.PORTAL_REGION = {
  "id": "sao-paulo",
  "tz": "America/Sao_Paulo",
  "data": "../sao-paulo-nowcast-data/",
  "languages": ["en"],
  "pages": ["index.html", "reports.html", "about.html"],
  "measures": ["smart_trap_catch"],
  "season_measure": null,
  "inputs": ["weather", "smart_traps", "mosquito_alert_reports"],
  "basemap": "osm",
  "funding_footer": true,
  "cells": true,
  "muni_series": false,
  "check_trap": false,
  "first_day": "2026-01-01"
};
