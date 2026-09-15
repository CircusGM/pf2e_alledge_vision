# PF2e All-Edge Vision & Known Enemy Hearing

Expanded vision and hearing of previously seen enemies for **PF2e on Foundry VTT 13–14**. Requires **libWrapper 1.13.5.1+**, Token Vision, and PF2e Rules-Based Vision. Expanded vision requires a square grid. V13 tested; V14 runtime testing pending.

## Vision and PF2e RAW

PF2e distinguishes **line of sight** from **cover**: a partially obstructed enemy can remain visible and targetable while benefiting from cover. The center-to-center cover check does not make every blocked center ray a loss of sight. See [Line of Sight](https://2e.aonprd.com/Rules.aspx?ID=2383) and [Cover](https://2e.aonprd.com/Rules.aspx?ID=2372).

Foundry's default vision originates at the center of your token. This module expands vision to points along all four edges of its space, letting casters and ranged attackers see and select targets exposed around corners without moving their token or activating a temporary peek.

Use a separate cover module, such as **[PF2e Toolbelt's Auto Cover](https://github.com/reonZ/pf2e-toolbelt/wiki/Auto-Cover)**, to apply the appropriate cover bonuses. This module handles visibility; cover, attack flat checks, and line-of-effect enforcement remain separate. Hearing an enemy through a solid wall does not make an attack through it legal.

Expanded vision uses samples, so very narrow openings can still be missed. Start with **4 or 8 samples** for performance.

## Hearing

Players hear the current location of **hostile enemies they have seen**, shown as PF2e's hearing silhouette. Hearing gives an imprecise location without revealing the surrounding map.

- Choose **anywhere on the scene** or a **maximum distance in whole feet** (default: 60).
- Allow hearing around corners and through walls, or enable **Respect sound-blocking walls**.
- GM **Hide/Reveal** clears the enemy from hearing memory. Players must see it again before hearing resumes.
- **Token Configuration → Suppress known-enemy hearing** lets the GM silence a specific enemy, for example after a successful Sneak.

The seen-before requirement and hearing range are configurable table rules, not universal PF2e RAW.

## Settings

Vision and hearing have independent on/off settings. Vision also offers sample density and a total sample limit. Turning hearing off restores PF2e's normal hearing behavior.

## License

[CC BY-NC-SA 4.0](LICENSE) · CircusGM · Discord: Malvargr
