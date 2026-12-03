# Nordic-Knot | The Salt Counter

A Studio 1801 website concept for Nordic-Knot's Scandinavian pretzel bakery. The buyer can explore three hero scenes, taste the grazing board through photo hotspots, and build a local pickup list for a particular occasion.

## Run locally

From this directory, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Static HTML, CSS, and JavaScript only. No install or build command is required. Serve this repository's root, with `index.html` and `assets/` kept together. The GitHub source view does not run the website.

## Five-minute demo

1. Drag or swipe across the hero, or choose a bake below the photo.
2. Select **Taste the board** from the first screen. Try the mustard hotspot and add the suggested pairing.
3. In **What are you bringing?**, choose an occasion. Check the suggested items, change the planned pickup date, and add the plan.
4. Open **Pickup list** to check quantities, copy the list, or continue to the bakery's Square store.
5. Open **Bake sheet demo** in the footer to show the sample-only operations workflow.

## Before public launch

- Confirm photography usage, current prices, availability, product and allergen descriptions, pickup location, and lead times with Nordic-Knot.
- The current pickup planner stores data in this browser. It passes neither carts nor payments to Square. Square is authoritative for transactions.
- The bake sheet uses sample data. A production integration requires agreement on systems, permissions, data ownership, and the bakery's real workflow.
- The preview is set to `noindex,nofollow`. That is not an access control; keep the concept on a private preview until it is approved.
