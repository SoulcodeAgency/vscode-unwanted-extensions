import * as vscode from 'vscode';
import { Configs, ExtensionRule, ExtensionRules, ParsedRule, VersionMatch } from './types';
import * as Hjson from 'hjson';
import { logger } from './extension';
import semver = require('semver');

/**
 * VSCode reads `.vscode/extensions.json` and the `extensions` block of `*.code-workspace` itself.
 * The `recommendations` of those files therefore belong to VSCode and we must not act on them,
 * otherwise we would just duplicate the recommendation prompt VSCode already shows.
 *
 * Our own files (like `.vscode/extensionsVersionCheck.jsonc`) are not known to VSCode,
 * so `recommendations` defined there are ours to handle, including version ranges.
 */
export function isVsCodeOwnedConfig(uri: vscode.Uri): boolean {
    const fileName = uri.path.split('/').pop() ?? '';
    return fileName === 'extensions.json' || fileName.endsWith('.code-workspace');
}

/**
 * Parse a single entry like `publisher.name` or `publisher.name@^1.0.0`
 */
export function parseExtensionRule(entry: string, source: string): ParsedRule {
    const raw = entry.trim();
    if (!raw) {
        return { ok: false, error: 'Entry is empty' };
    }

    // Extension ids never contain an "@", so the first one separates the id from the version range
    const separatorIndex = raw.indexOf('@');
    const id = (separatorIndex === -1 ? raw : raw.slice(0, separatorIndex)).trim();
    const range = separatorIndex === -1 ? undefined : raw.slice(separatorIndex + 1).trim();

    if (!id) {
        return { ok: false, error: `"${raw}" does not contain an extension id` };
    }
    // An invalid range would silently behave like "no match" instead of throwing,
    // so we have to reject it here, otherwise a typo would be reported as a version mismatch
    if (range !== undefined && (range === '' || semver.validRange(range) === null)) {
        return { ok: false, error: `"${raw}" does not contain a valid SemVer range` };
    }

    return { ok: true, rule: { raw, id, range, source } };
}

/**
 * Compare an installed extension version against a configured SemVer range
 */
export function checkVersion(installedVersion: string, range: string): VersionMatch {
    // VSCode extensions are published as "x.y.z", but a sideloaded extension could be anything
    if (!semver.valid(installedVersion)) {
        return 'invalid-version';
    }
    return semver.satisfies(installedVersion, range) ? 'satisfied' : 'not-satisfied';
}

/**
 * Group rules by extension id, so we can report a maximum of 1 notification per extension.
 * Extension ids are compared case insensitive, like VSCode does.
 */
export function groupRulesById(rules: ExtensionRule[]): Map<string, ExtensionRule[]> {
    const grouped = new Map<string, ExtensionRule[]>();
    rules.forEach(rule => {
        const key = rule.id.toLowerCase();
        grouped.set(key, [...(grouped.get(key) ?? []), rule]);
    });
    return grouped;
}

function parseEntries(entries: string[] | undefined, source: string): ExtensionRule[] {
    const rules: ExtensionRule[] = [];
    (entries ?? []).forEach(entry => {
        const parsed = parseExtensionRule(entry, source);
        if (parsed.ok) {
            rules.push(parsed.rule);
        } else {
            logger.appendLine(`Ignoring invalid entry in ${source}: ${parsed.error}`);
        }
    });
    return rules;
}

export async function getJsonConfig(uri: vscode.Uri): Promise<Configs> {
    const buffer = await vscode.workspace.fs.readFile(uri);
    // Hjson can handle/ignore comments within the json file
    const config: Configs = Hjson.parse(buffer.toString());

    // If workspace settings, return only the extensions
    if (config.extensions) {
        return config.extensions;
    }
    return config;
}

export async function getExtensionsJson(verbose = false): Promise<ExtensionRules> {
    // Check for default extensions.json file as well as extended ones with version numbers
    const fileGlob = '**/.vscode/extensions*.{json,jsonc}';
    const excludePattern = '**/node_modules/**';
    const files = await vscode.workspace.findFiles(fileGlob, excludePattern);

    logger.appendLine(`Found ${files.length} extension configuration files`);
    files.forEach(file => logger.appendLine(`- ${file.fsPath}`));

    // Add Workspace file if one exists
    const workspaceFile = vscode.workspace.workspaceFile;
    if (workspaceFile) {
        files.push(workspaceFile);
        logger.appendLine('');
        logger.appendLine(`Workspace file found: ${workspaceFile.fsPath}`);
        logger.appendLine('');
    }

    if (files.length === 0) {
        verbose && vscode.window.showWarningMessage('No defined extensions found, please define "unwantedRecommendations" within the ".vscode/extensions.json" file. See [documentation](https://github.com/SoulcodeAgency/vscode-unwanted-extensions) for more details.');
        logger.appendLine('No ".vscode/extensions.json" file found and no workspace is open');
        throw new Error('No ".vscode/extensions.json" file found and no workspace is open');
    } else {
        const perFile = await Promise.all(files.map(async file => {
            const config = await getJsonConfig(file);
            const source = file.fsPath;

            const hasConfig = config.recommendations || config.unwantedRecommendations;
            if (hasConfig) {
                logger.appendLine(`Found configuration in file: ${source}`);
            } else {
                logger.appendLine(`No configuration found in file: ${source}`);
            }

            // "unwantedRecommendations" are handled by us within every configuration file
            const unwantedRecommendations = parseEntries(config.unwantedRecommendations, source);

            // "recommendations" are only handled by us within our own configuration files
            let recommendations: ExtensionRule[] = [];
            if (isVsCodeOwnedConfig(file)) {
                const amount = config.recommendations?.length ?? 0;
                if (amount > 0) {
                    logger.appendLine(`Skipping ${amount} "recommendations" in ${source}, this file is handled by VSCode itself`);
                }
            } else {
                recommendations = parseEntries(config.recommendations, source);
            }

            return { recommendations, unwantedRecommendations };
        }));

        // Merge in file order, so that "last matching rule wins" stays predictable
        const configs: ExtensionRules = {
            recommendations: [],
            unwantedRecommendations: [],
        };
        perFile.forEach(fileRules => {
            configs.recommendations.push(...fileRules.recommendations);
            configs.unwantedRecommendations.push(...fileRules.unwantedRecommendations);
        });

        logger.appendLine('');

        if (configs.recommendations.length > 0) {
            logger.appendLine(`Found ${configs.recommendations.length} recommended extensions defined in the configuration`);
        } else {
            logger.appendLine('No recommendation definitions found in the configs');
        }
        if (configs.unwantedRecommendations.length > 0) {
            logger.appendLine(`Found ${configs.unwantedRecommendations.length} unwanted extensions defined in the configuration`);
        } else {
            logger.appendLine('No unwanted extensions defined in the configs');
        }
        return configs;
    }
}

export async function isConfirm(message: string, detail?: string): Promise<boolean> {
    interface MsgItem extends vscode.MessageItem { value: 'confirm' | 'cancel' };

    const data = await vscode.window.showInformationMessage<MsgItem>(
        message,
        { modal: true, detail: detail },
        { title: 'Yes', value: 'confirm' },
        { title: 'Cancel', isCloseAffordance: true, value: 'cancel' },
    );
    return data?.value === 'confirm';
}


export function showExtensionsInMarketplaceSearch(extensions: string[]) {
    vscode.commands.executeCommand('workbench.extensions.search', '@id:' + extensions.join(", @id:"));
}
