# Petroleum Engineering at UD–DUT — Demo Website

Demo microsite for the **Petroleum Engineering** programme at the **University of Danang – University of Science and Technology (UD–DUT)**.

Built from the project proposal deck *"Website Kỹ thuật Dầu khí – ĐH Bách khoa Đà Nẵng"* (V2, 11/2026).

## Purpose

This is a **static HTML demo** of a proposed English-language microsite to be hosted inside the official UD–DUT ecosystem (canonical: `en.dut.udn.vn/petroleum-engineering/`). It supports the QS World University Rankings by Subject (Engineering — Petroleum) evidence strategy.

## Sections

- **Hero** — positioning & key stats
- **QS indicators** — indicators the website must make visible (AR, ER, Citations, H-index, IRN)
- **Programme pillars** — process design, refining & gas, simulation, piping/corrosion, HSE, hydrogen & renewables
- **Research** — publications, verified links, trends, H-index
- **News & events** — posts (published only on public site)
- **Admin** — content management dashboard (see below)
- **Contact** — inquiry form

## Admin (`/#/admin`)

A built-in demo admin panel for content management, accessible at `https://dcquan97.github.io/Petroleum-Engineering/#/admin`:

- **Dashboard** — KPIs (total posts, published, drafts, words), posts per month, by type, recent activity
- **Posts** — search + filter by status/type, CRUD (edit / publish / unpublish / duplicate / delete)
- **New post** — editor with live preview
- **Site info** — logo, banner, headline, SEO (admin only)
- **Account settings** — profile, avatar, sign-in activity, team & permissions

> **Demo mode:** the admin currently stores data in the browser's `localStorage` (sample seed data, per-visitor). It is a UI demo for review/sign-off. After approval, the storage shim is swapped for a real backend (Firestore/API) — the data API (`collection.onSnapshot`, `doc.get/set/update/delete`) is kept unchanged to make the swap trivial.

## Run locally

Open `index.html` in any browser — no build step required.

## Live demo

GitHub Pages: `https://dcquan97.github.io/Petroleum-Engineering/`

## Author

Product Owner: **Đoàn Trung Quân** — Petroleum Engineering, UD–DUT
