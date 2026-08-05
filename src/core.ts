import { Configs } from './types';
import * as Hjson from 'hjson';
import semver = require('semver');

export type InstalledExtension = {
    id: string;
    displayName: string;
    version: string;
};

export type UnwantedFinding = {
    id: string;
    message: string;
};

export type EvaluateOptions = {
    log?: (line: string) => void;
    onEntry?: (entry: string) => void;
};

export function parseUnwantedEntry(entry: string): { id: string; versionRange: string | undefined } {
    const [id, versionRange] = entry.split('@');
    return { id, versionRange };
}

export function evaluateUnwantedExtensions(
    unwantedRecommendations: string[],
    installedExtensions: InstalledExtension[],
    options: EvaluateOptions = {},
): UnwantedFinding[] {
    const log = options.log ?? (() => { });

    // Collect all unwanted extensions which are still enabled.
    // Keyed by the id as written in the configuration: one finding per extension, last matching rule wins.
    const findings: { [id: string]: string } = {};

    for (const entry of unwantedRecommendations) {
        log('');
        options.onEntry?.(entry);

        const { id, versionRange } = parseUnwantedEntry(entry);
        log('### ' + id + '@' + versionRange);

        // Only enabled extensions are part of the installed extensions list
        const unwantedExtension = installedExtensions.find(
            extension => extension.id.toLowerCase() === id.toLowerCase(),
        );
        log(`Is ${unwantedExtension ? 'enabled' : 'disabled'}`);

        // Check if the versionRange matches the version string, if there is a versionRange
        let versionMatch = undefined;
        if (unwantedExtension && versionRange) {
            const extensionVersion = unwantedExtension.version;
            if (semver.satisfies(extensionVersion, versionRange)) {
                log(`Version range "${extensionVersion}" matches "${versionRange}"`);
                versionMatch = true;
            } else {
                log(`Version range "${extensionVersion}" does NOT match "${versionRange}"`);
                versionMatch = false;
            }
        }

        // Extension must be enabled and if versionMatch exists it must be true (or undefined)
        if (unwantedExtension && versionMatch !== false) {
            const messageUnwantedExtension = `Its recommended to disable "${unwantedExtension.displayName}" (${unwantedExtension.id}) for this workspace`;
            const messageUnwantedExtensionVersion = `Its recommended to install another version of "${unwantedExtension.displayName}" for this workspace. Not recommended: ${unwantedExtension.id}@${versionRange}`;
            const message = versionMatch ? messageUnwantedExtensionVersion : messageUnwantedExtension;

            findings[id] = message;
            log(message);
        }
    }

    return Object.entries(findings).map(([id, message]) => ({ id, message }));
}

export function mergeConfigs(configs: Partial<Configs>[]): Configs {
    const merged: Configs = {
        recommendations: [],
        unwantedRecommendations: [],
    };

    for (const config of configs) {
        if (config.recommendations) {
            merged.recommendations = [...merged.recommendations, ...config.recommendations];
        }
        if (config.unwantedRecommendations) {
            merged.unwantedRecommendations = [...merged.unwantedRecommendations, ...config.unwantedRecommendations];
        }
    }

    return merged;
}

export function getUpdateMessage(
    previousVersion: string | undefined,
    currentVersion: string | undefined,
    updateMessages: { [version: string]: string },
): string | undefined {
    if (previousVersion === currentVersion) {
        return undefined;
    }

    // Only show a message if the new version has one and it differs from the
    // previous version's message (identical texts, e.g. pre-release vs release, stay silent)
    if (
        currentVersion &&
        updateMessages[currentVersion] &&
        (previousVersion === undefined || updateMessages[currentVersion] !== updateMessages[previousVersion])
    ) {
        return updateMessages[currentVersion];
    }

    return undefined;
}

export function parseConfig(content: string): Partial<Configs> {
    // Hjson can handle/ignore comments within the json file
    const config: Configs = Hjson.parse(content);

    // If workspace settings, return only the extensions
    if (config.extensions) {
        return config.extensions;
    }
    return config;
}
