# Sunrise Home Decor (`sunrisehomedecor.co`)

A full-stack storefront for **Sunrise Home Decor** featuring a **Live Visual Edit Panel** and an **Administrator Panel** where every part of the website can be edited manually and persisted to disk.

## Quick Start

1. Run the server (zero npm dependencies required):
   ```bash
   node server.js
   ```
   Or double-click `start.bat` on Windows.

2. Open in your browser:
   - **Storefront**: `http://localhost:3000/`
   - **Live Visual Edit Panel**: `http://localhost:3000/?edit=1` (or click **Edit Panel** in the bottom-right / header bar)
   - **Administrator Panel**: `http://localhost:3000/admin`

## Default Admin Credentials
- **Username**: `admin`
- **Password**: `sunrise2026`

*(You can change your username and password anytime inside **Admin Panel → Settings & Security**.)*

## What You Can Edit Manually
- **Visual Edit Panel (`/?edit=1`)**:
  - Click-to-edit headlines, paragraphs, badges, buttons, and images directly on the live page
  - Toggle section visibility and reorder sections
  - Live theme customizer (colors, typography pairing, border radius, button style)
  - Announcement bar, hero banner, brand story, lookbook, testimonials, and footer editor
- **Administrator Panel (`/admin`)**:
  - Product catalog (create, edit, delete, SKU, pricing, stock, featured flags, image upload)
  - Category manager
  - Order management & fulfillment status updates
  - Styling consultation inquiries & newsletter subscribers
  - Media library with local image uploads
  - JSON Backup / Restore / Factory Reset
