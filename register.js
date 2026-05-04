Hooks.once('babele.init', (babele) => {
    babele.register({
        module: 'traduccion-coc-core-es',
        lang: 'es',
        dir: 'compendium/es'
    });

    /**
     * Converter for embedded spells in tome items (system.spells array).
     * The translation JSON provides a "spells" object mapping spell _id to {name, description}.
     */
    babele.converters['tomeSpells'] = function(originalSpells, spellTranslations) {
        if (!Array.isArray(originalSpells)) return originalSpells;
        if (!spellTranslations || typeof spellTranslations !== 'object') return originalSpells;
        return originalSpells.map(spell => {
            const t = spellTranslations[spell._id];
            if (!t) return spell;
            const translated = foundry.utils.deepClone(spell);
            if (t.name) translated.name = t.name;
            if (t.description && translated.system?.description) {
                translated.system.description.value = t.description;
            }
            return translated;
        });
    };
});

/**
 * Inject translated fields into item and actor sheets as fallback when
 * Babele's document wrapper hasn't fired (e.g. direct compendium open).
 */
Hooks.once('ready', () => {
    if (!game.modules.get('lib-wrapper')?.active) return;

    // ---- Items (weapons, spells, tomes, etc.) ----
    libWrapper.register(
        'traduccion-coc-core-es',
        'foundry.appv1.sheets.ItemSheet.prototype.getData',
        function (wrapped, ...args) {
            const sheetData = wrapped.call(this, ...args);
            const item = this.item ?? this.document;
            if (!item?.pack || !game.babele?.packs) return sheetData;

            const tc = game.babele.packs.get(item.pack);
            if (!tc?.hasTranslation(item)) return sheetData;

            const t = tc.translationsFor(item);
            if (!t) return sheetData;

            // Always translate system.skillName (not covered by Babele default mapping)
            if (t.name && sheetData.data?.system != null)
                sheetData.data.system.skillName = t.name;

            // Apply description and specialDescription as fallback
            if (!item.flags?.babele?.translated) {
                if (t.name && sheetData.data) sheetData.data.name = t.name;
                if (t.description && sheetData.data?.system?.description != null)
                    sheetData.data.system.description.value = t.description;
                if (t.specialDescription && sheetData.data?.system?.description != null)
                    sheetData.data.system.description.special = t.specialDescription;
            }

            return sheetData;
        },
        'WRAPPER'
    );

    // ---- Actors (monsters, NPCs) ----
    libWrapper.register(
        'traduccion-coc-core-es',
        'foundry.appv1.sheets.ActorSheet.prototype.getData',
        async function (wrapped, ...args) {
            const sheetData = await wrapped.call(this, ...args);
            const actor = this.actor ?? this.document;
            if (!actor?.pack || !game.babele?.packs) return sheetData;

            const tc = game.babele.packs.get(actor.pack);
            if (!tc?.hasTranslation(actor)) return sheetData;

            const t = tc.translationsFor(actor);
            if (!t) return sheetData;

            // Always apply name if not yet translated
            if (t.name && sheetData.data && !actor.flags?.babele?.translated)
                sheetData.data.name = t.name;

            // Always inject description regardless of babele.translated flag:
            // CoC7NPCSheet pre-enriches biography HTML inside wrapped.call(), so
            // even if Babele mapped personalDescription.value, the enriched field
            // already captured the old English text. We must re-enrich here.
            if (t.description) {
                const bio = sheetData.data?.system?.biography;
                if (bio != null) {
                    if (bio.personalDescription == null) bio.personalDescription = {};
                    bio.personalDescription.value = t.description;
                }
                if ('enrichedBiographyPersonalDescription' in sheetData) {
                    sheetData.enrichedBiographyPersonalDescription =
                        await TextEditor.enrichHTML(t.description, {
                            async: true,
                            secrets: sheetData.editable ?? false
                        });
                }
            }

            return sheetData;
        },
        'WRAPPER'
    );
});
