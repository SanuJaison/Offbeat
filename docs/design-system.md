# Offbeat design system

## Direction

Offbeat should feel like a considered travel journal made for everyday discovery: bold, clear, spacious and photographic. Build the interface around black and white, with lime as a small, recognizable accent. Keep the interface focused on places and the people describing them.

Premium comes from typography, composition, restrained color and useful detail. Avoid decorative gradients, heavy shadows, excessive borders, glossy cards and generic dashboard patterns.

## Appearance modes

| Mode | Behavior |
| --- | --- |
| **System** | Default. Follow the phone's light or dark appearance, including live changes while Offbeat is open. |
| **Black** | Use a pure-black main canvas with light text and restrained dark surfaces. |
| **White** | Use a white main canvas with dark text and restrained light surfaces. |

System resolves a dark appearance to Black and a light appearance to White. An explicit Black or White selection stays selected when the device appearance changes. Lime remains the identity accent in both palettes.

Users can choose a mode from **Profile → Appearance** and from the welcome screen before signing in. The selected preference persists in native SecureStore or browser local storage; it is separate from authentication and remains available after sign-out. The controls expose their labels and selected state to assistive technology.

The theme should cover screens, forms, keyboard appearance, loading and error states, navigation transitions, tab bars and the root background. Status-bar icons must contrast with the resolved background. Keep the Expo application appearance configured as automatic so System can follow the device.

## Visual foundations

- **Canvas:** true black in Black mode and white in White mode; slightly differentiated surfaces provide hierarchy.
- **Primary ink:** near-white in Black mode and near-black in White mode for headings, navigation and readable primary content.
- **Accent:** soft lime for selected moments and brand details. Use dark text over lime.
- **Secondary ink:** a readable neutral for supporting copy, labels and metadata.
- **Borders:** subtle neutral hairlines; reserve elevation for floating controls.
- **Typography:** Inter throughout. Large, tightly spaced headings establish hierarchy; body copy stays open and readable. Use regular and medium weights for longer content, semibold and bold for actions and headings.
- **Spacing:** favor a small reusable scale based on 4px increments. Screen padding is normally 24px, reduced thoughtfully on narrow devices.
- **Shape:** softly rounded inputs and cards, with pill-shaped chips and compact circular icon actions. A coherent radius system matters more than rounding every element.

The shared `mobile/src/theme.js` module is the source of truth for exact colors and fonts. Components consume the resolved theme and recreate styles when it changes, rather than importing a fixed palette. Use semantic roles such as background, text, muted text, border and accent. Photo overlays or permanently dark brand cards need their own foreground tokens; a general text token can invert when the palette switches.

## Photography

Let large, well-cropped photographs create atmosphere. Brand imagery on the welcome screen is editorial artwork; it must not masquerade as a user post, verified destination, recommendation or popularity signal. Community content later uses the photographs attached to actual backend records.

The current landscape, cafe and mountain photographs are bundled Unsplash assets. Their [source references](../mobile/assets/README.md) live beside the images. They do not require a live image-host request to render the welcome experience.

Keep text legible through composition or a restrained scrim where necessary. Provide a calm fallback when an image fails. Do not manufacture place names, reviews, user counts or visit claims to fill the interface.

## Screen anatomy

### Welcome

A compact Offbeat wordmark, confident headline and deliberate photo composition explain the feeling of the app. “Get started” is the primary action; “Sign in” remains easy to find. Keep text and controls comfortably above safe-area boundaries.

### Authentication

Use a quiet brand header, clear headline, persistent field labels and one primary action. Forms scroll above the keyboard. Show submission progress and useful field errors without losing input. Password visibility is a labelled, accessible control. Only offer authentication methods that actually work.

### Discover and Explore

Place discovery is content-first. Mood and category choices should be compact and legible, with clear selected states. Once the discovery API exists, photographs and community experiences lead the screen; maps support the experience. During the foundation phase, use honest empty states without invented feed posts or recommendations.

### Create and Messages

Preserve the five-tab navigation from the specification. A clear empty state explains unavailable content or the next action without dead buttons, pretend conversations or technical implementation details in the product interface.

### Profile

Give the avatar, display name and biography room to breathe. Use actual account data. Separate social reach from contribution reputation; a follower count is not a trust signal. Editing the profile should feel like a small, focused task, with save progress and a clear result.

The Appearance row opens the same Black, White and System choices available before sign-in. Changing appearance should preserve navigation state and unsaved form input.

### Navigation

Use five consistently labelled tabs: Discover, Explore, Create, Messages and Profile. Give Create a restrained accent, and keep the active tab clear through more than color alone. The tab bar should not dominate a small display.

## Interaction and accessibility

- Interactive targets are at least 44px, preferably 48px, with room between adjacent actions.
- Support safe areas, keyboard avoidance, narrow screens and system text scaling. Avoid fixed-height content containers that clip text.
- Target at least 4.5:1 contrast for ordinary text and 3:1 for large text and meaningful controls. Lime backgrounds need dark labels.
- Buttons, tabs, image controls and password visibility toggles need meaningful accessibility labels and states.
- Check text and control contrast in both palettes. Appearance choices use a visible selected indicator and an accessible selected state, not color alone.
- Labels persist after typing. Errors identify the affected field and explain how to fix it. Color alone never communicates an error or selection.
- Loading states reserve context and prevent duplicate submissions. Offline and error states offer a genuine retry action when available.
- Avoid distracting animation. Press feedback should be brief and subtle, and decorative motion must respect reduced-motion preferences.
- Ask for device permissions only when a user triggers the relevant action. Avatar selection must handle cancellation and denied photo access without breaking the form.

## Product copy

Write like a helpful local: short, direct and welcoming. Explain what the user can do next. Keep internal phase numbers, API names, database details and development status out of normal product flows. Document those details in the repository instead.
