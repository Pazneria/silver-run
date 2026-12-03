# Clothing pass 1
This goes over the current audited Pages archives, after every terrain and story overlay. No models or textures are replaced. The installer checks the exact two existing entry points before writing.

- Player: tailored the lower wool tunic and applied separate low-cost thigh-driven shapes for front/back and left/right. The belt, body, cuffs, and animation are unchanged. Face, lining and stitches use the same deformation; no per-frame GPU readback or physics.
- Surveyor: uses the already-posed trouser triangles as a close-range collision guide for his coat panels, tied to the existing movement update; no updates for departed rooms.
- Forge Master, clerk, other villagers, and sleeves are unchanged. Do not apply another character’s fit without testing their garments and motion.

QA: use the exact staged runtime and a Node ESM package boundary for the original .js modules. Copy the qa/*.mjs files to that staged root and run the two fit scripts there. The probe counts unique outer-cloth triangles crossing the specified trouser surface, summed across the sampled frames. It does not test every transition, or every piece of clothing. Render in Chromium/WebGL2 for the visual check. The patched playtest booted, loaded Player B at Alder Crossing, and accepted keyboard movement with zero page or asset-request errors.
