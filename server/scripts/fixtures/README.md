# Photo-screening fixtures

These images are used only by `scripts/smoke-places.mjs` to prove that the
screening gate accepts place experiences and rejects private interiors. They are
not shipped in the app.

| File | What it proves | Source / licence |
| --- | --- | --- |
| `bedroom.jpg` | a bedroom is rejected | [Unsplash](https://images.unsplash.com/photo-1505693416388-ac5ce068fe85), Unsplash License |
| `beach.jpg` | a beach is accepted | [Unsplash](https://images.unsplash.com/photo-1507525428034-b723cf961d3e), Unsplash License |
| `fish-boat.jpg` | a fish/boat scene is accepted | Suresh Babunair, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Country_boats_used_for_catch_in_the_sea_-_panoramio.jpg), CC BY 3.0 |
| `bird-wetland.jpg` | birds in nature are accepted | Gannu03, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_wetland_full_of_birds,_Kerala_01.jpg), CC BY-SA 4.0 |

Only resize/crop them if the assertions still pass.
