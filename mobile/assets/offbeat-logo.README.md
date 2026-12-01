# Offbeat identity assets

## Active identity: selected option 05

The user selected **Offbeat Wordmark**, option 05 from the second concept set, on 1 December 2026. The active identity is its custom joined double-f symbol and lowercase wordmark with an orange full stop. Black / White / System themes retain their existing app palettes; the selected brand artwork follows text contrast.

- `offbeat-05-mark.png`: transparent black double-f mask; app symbol, Android adaptive foreground and monochrome icon, light native splash.
- `offbeat-05-wordmark-mask.png`: transparent black custom lettering. `BrandWordmark` uses the image's alpha as a theme-coloured mask and renders the orange dot as a native circle.
- `offbeat-05-icon.png`: opaque white square app icon and web favicon.
- `offbeat-05-splash-dark.png`: white symbol on opaque black for the native dark splash.

All four image assets were prepared from the selected concept with built-in imagegen and copied unchanged. Rough white transparent variants were rejected; runtime tinting of the clean black masks keeps the exact same silhouette across themes. The selected original remains in `artifacts/logo-options-v2/05-offbeat-wordmark.png`; exact production prompts and original generated paths are recorded in `artifacts/logo-05-production.json`.

`BrandMark.jsx` and `BrandedLoading.jsx` use these files. The loading animation retains reduced-motion support, native-driver transforms and immediate readiness-based navigation, with the selected orange accent and the product line “Discover places. Share experiences.” The custom wordmark no longer depends on Inter finishing loading.

Expo Go shows the updated in-app identity after reload. A newly built standalone app is required to apply the installed launcher icon and native splash configuration.

## Previous identity (retained source history)

The following earlier assets are no longer referenced by active branding. They were created with the built-in `image_gen` tool. Their symbol was a rounded open O with a detached trail segment.

| Archived project file | Previous usage |
| --- | --- |
| [offbeat-logo-mark.png](./offbeat-logo-mark.png) | Transparent mark inside the app's forest tile; headers and animated loading |
| [offbeat-logo-icon.png](./offbeat-logo-icon.png) | Opaque app icon, web favicon, native splash |
| [offbeat-logo-adaptive.png](./offbeat-logo-adaptive.png) | Android foreground with generous transparent masking margins |

The originals were copied unchanged into this project. No scripted artwork editing, recoloring, cropping, or raster resizing was performed. Expo generates the required native asset sizes when building. Native icon/splash configuration takes effect in a new application build; Expo Go retains parts of its own native launch experience.

## Original mark prompt

Use case: logo-brand. Create one original premium brand symbol for Offbeat, a mobile community for discovering interesting places through real people's experiences. Asset type: production app brand mark on a genuinely transparent background. Design a bold, memorable abstract lowercase O shaped by a single gently winding path: a rounded almost-circular loop with a deliberate off-center opening toward the upper right and one small separated trail segment suggesting a new direction. Make the silhouette simple and strong at 32 pixels. Flat vector-like geometry, precise clean edges, no gradients, no shadows, no lighting, no texture. Use a single solid fresh lime color, approximately #D2F87A; the negative space is transparent. Center the symbol on a square canvas, generous but not excessive transparent safe margin, symbol occupying about 64 percent of the canvas. It should feel thoughtful, outdoorsy, contemporary, and slightly unexpected. No letters or wordmark, no text, no compass needles, no map pins, no arrows, no mountains, no decorative frame, no mockup, no watermark. Render just this one finished symbol, not a grid or presentation sheet.

## App icon edit prompt

Use case: precise-object-edit / logo-brand. The supplied image is the approved Offbeat brand symbol. Produce the matching production mobile app icon. Preserve the exact recognizable broken rounded O silhouette and detached upper-right trail segment. Keep the symbol solid lime #D2F87A, clean flat crisp vector-like edges (remove any tiny stray edge speckles), centered at the same scale and position. Change the transparent backdrop to one completely uniform full-bleed deep forest green #183B2C, reaching every corner. Output a perfect square app icon, ideally 1024 by 1024. No rounded outer corners (the phone OS supplies its own mask). No gradients, shadows, texture, border, wordmark, text, or additional shapes. One icon only.

## Android foreground edit prompt

Use case: precise-object-edit. The supplied image is the approved Offbeat lime broken-O logo mark. Create an Android adaptive-icon foreground asset: preserve the exact broken loop and detached upper-right trail segment, same solid lime color and shape. Make the entire combined symbol smaller and optically centered within a transparent square canvas, with every visible part contained inside the central 54 percent of the canvas width and height, leaving large even transparent safety margins all around. Clean smooth antialiased edges with no stray speckles. True transparent background, including the hole of the O. No background square, no text, no frame, no other objects. The only change is safe padding around the exact same logo silhouette.

## Loading behavior

`BrandMark.jsx` renders the generated symbol. `BrandedLoading.jsx` reveals it with a spring, an orbiting trail point, and an indeterminate moving line. Native builds use the native animation driver. Reduced Motion displays the same identity without animation. No fabricated progress percentage or minimum loading duration is used; navigation proceeds as soon as startup is ready. The loading component can use system fonts before Inter finishes loading and exposes `onLayout` for dismissing the native splash when the JavaScript surface is visible.
