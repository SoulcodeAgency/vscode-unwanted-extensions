// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { ExtensionContext } from 'vscode';
import { ExtensionRule } from './types';
import { checkVersion, getExtensionsJson, groupRulesById, isConfirm, showExtensionsInMarketplaceSearch } from './utils';
import { checkUpdateNotification } from './update';

export const logger = vscode.window.createOutputChannel("Unwanted extensions");

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
	logger.appendLine('Extension "vscode-unwanted-extensions" is now active!');

	// Check for extension updates and show according message
	checkUpdateNotification(context);

	// Check for extensions
	checkingExtensions(context);

	// The command has been defined in the package.json file
	let disposable = vscode.commands.registerCommand('vscode-unwanted-extensions.checkPackages', () => {
		checkingExtensions(context, true);
	});

	context.subscriptions.push(disposable);
}

function findInstalledExtension(extensionId: string) {
	// Note: VSCode only exposes enabled extensions, disabled ones are not part of this list
	return vscode.extensions.all.find(extension => extension.id.toLowerCase() === extensionId.toLowerCase());
}

/**
 * Collect the unwanted extensions which are still enabled.
 * An unwanted extension is a problem when it is enabled AND the configured range matches.
 * If multiple rules exist for the same extension, the last matching rule is reported.
 */
function collectUnwantedWarnings(rules: ExtensionRule[], onProgress: (rule: ExtensionRule) => void): { [key: string]: string } {
	const warnings: { [key: string]: string } = {};

	rules.forEach(rule => {
		logger.appendLine('');
		onProgress(rule);
		logger.appendLine("### " + rule.raw + ` (${rule.source})`);

		// Check if the extension is installed
		const unwantedExtension = findInstalledExtension(rule.id);
		logger.appendLine(`Is ${unwantedExtension ? "enabled" : "disabled"}`);
		if (!unwantedExtension) {
			return;
		}

		// Check if the range matches the installed version, if there is a range
		let versionMatch = undefined;
		if (rule.range) {
			const extensionVersion = unwantedExtension.packageJSON.version;
			const result = checkVersion(extensionVersion, rule.range);
			if (result === 'invalid-version') {
				logger.appendLine(`Version "${extensionVersion}" is not a valid SemVer version, skipping this rule`);
				return;
			}
			versionMatch = result === 'satisfied';
			logger.appendLine(`Version "${extensionVersion}" ${versionMatch ? "matches" : "does NOT match"} "${rule.range}"`);
		}

		// Extension must be enabled and if versionMatch exists it must be true (or undefined)
		if (versionMatch !== false) {
			const messageUnwantedExtension = `Its recommended to disable "${unwantedExtension.packageJSON.displayName}" (${unwantedExtension.id}) for this workspace`;
			const messageUnwantedExtensionVersion = `Its recommended to install another version of "${unwantedExtension.packageJSON.displayName}" for this workspace. Not recommended: ${unwantedExtension.id}@${rule.range}`;
			const message = versionMatch ? messageUnwantedExtensionVersion : messageUnwantedExtension;

			// Add the unwanted extension to the list
			warnings[rule.id.toLowerCase()] = message;
			logger.appendLine(message);
		}
	});

	return warnings;
}

/**
 * Collect the recommended extensions which are missing or installed in a non matching version.
 * The logic is inverted compared to the unwanted extensions: here a range describes the version
 * you WANT, so NOT matching it is the problem.
 * If multiple rules exist for the same extension, all of them have to be satisfied.
 */
function collectRecommendationWarnings(rules: ExtensionRule[], onProgress: (rule: ExtensionRule) => void): { [key: string]: string } {
	const warnings: { [key: string]: string } = {};

	groupRulesById(rules).forEach((rulesOfExtension, extensionId) => {
		logger.appendLine('');
		rulesOfExtension.forEach(rule => onProgress(rule));
		logger.appendLine("### " + rulesOfExtension.map(rule => rule.raw).join(", ") + ` (${rulesOfExtension[0].source})`);

		const recommendedExtension = findInstalledExtension(extensionId);
		if (!recommendedExtension) {
			// We can not distinguish between "not installed" and "disabled for this workspace",
			// VSCode does not expose disabled extensions
			logger.appendLine(`Is not installed or disabled`);
			const ranges = rulesOfExtension.map(rule => rule.range).filter(Boolean);
			const versionInfo = ranges.length > 0 ? ` in version ${ranges.join(" and ")}` : '';
			const message = `Its recommended to use "${rulesOfExtension[0].id}"${versionInfo} for this workspace. It is not installed, or disabled for this workspace.`;
			warnings[extensionId] = message;
			logger.appendLine(message);
			return;
		}

		const extensionVersion = recommendedExtension.packageJSON.version;
		logger.appendLine(`Is installed in version "${extensionVersion}"`);

		// All configured ranges have to be satisfied
		const unsatisfiedRanges: string[] = [];
		rulesOfExtension.forEach(rule => {
			if (!rule.range) {
				return;
			}
			const result = checkVersion(extensionVersion, rule.range);
			if (result === 'invalid-version') {
				logger.appendLine(`Version "${extensionVersion}" is not a valid SemVer version, skipping this rule`);
				return;
			}
			logger.appendLine(`Version "${extensionVersion}" ${result === 'satisfied' ? "matches" : "does NOT match"} "${rule.range}"`);
			if (result === 'not-satisfied') {
				unsatisfiedRanges.push(rule.range);
			}
		});

		if (unsatisfiedRanges.length > 0) {
			const message = `Its recommended to install another version of "${recommendedExtension.packageJSON.displayName}" for this workspace. Installed: ${extensionVersion}, recommended: ${unsatisfiedRanges.join(" and ")}`;
			warnings[extensionId] = message;
			logger.appendLine(message);
		}
	});

	return warnings;
}

async function checkingExtensions(context: ExtensionContext, verbose = false) {
	logger.appendLine('');
	const currentTime = new Date().toLocaleString();
	logger.appendLine(`###`);
	logger.appendLine(`### Checking... ###`);
	logger.appendLine(`### @ ${currentTime}`);
	logger.appendLine(`###`);
	logger.appendLine('');

	// Get the extensions.json content
	let configuration;
	try {
		configuration = await getExtensionsJson(verbose);
	} catch (error) {
		// Nothing to check, the reason has already been reported to the user
		return;
	}

	// Make sure that something is defined, otherwise we have nothing to do
	const amountOfUnwantedRecommendations = configuration.unwantedRecommendations.length;
	const amountOfRecommendations = configuration.recommendations.length;
	const amountOfRules = amountOfUnwantedRecommendations + amountOfRecommendations;
	if (amountOfRules === 0) {
		logger.appendLine("No unwanted extensions found.");
		verbose && vscode.window.showWarningMessage("No unwanted extensions found.");
		return;
	}

	vscode.window.withProgress({
		location: vscode.ProgressLocation.Notification,
		title: "Unwanted extensions",
		cancellable: false
	}, async (progress, token) => {
		// In case "cancellable" is set to true and the user canceled the operation
		token.onCancellationRequested(() => {
			logger.appendLine("User canceled operation");
		});

		return new Promise<void>(async (resolve) => {
			// Start checking for extensions
			progress.report({ increment: 25, message: "checking... 🕵️" });

			// Progress is already on 25, define the rest for every rule
			const progressStep = 75 / amountOfRules;
			const reportProgress = (rule: ExtensionRule) => progress.report({ increment: progressStep, message: rule.id + "..." });

			// Collect all unwanted extensions which are still enabled
			const enabledUnwantedRecommendations = collectUnwantedWarnings(configuration.unwantedRecommendations, reportProgress);
			// Collect all recommended extensions which are missing or installed in a non matching version
			const unfulfilledRecommendations = collectRecommendationWarnings(configuration.recommendations, reportProgress);

			const allWarnings = { ...enabledUnwantedRecommendations, ...unfulfilledRecommendations };

			// Go over all findings and show warnings
			Object.entries(allWarnings).map(async ([extensionId, message]) => {
				// Allow the user to click a single extension to verify in the extension marketplace
				const data = await vscode.window.showWarningMessage(message, { title: 'Show', value: 'show' },);
				if (data?.value === "show") {
					showExtensionsInMarketplaceSearch([extensionId]);
				}
			});

			const affectedExtensionIds = Object.keys(allWarnings);
			const amountOfAffectedExtensions = affectedExtensionIds.length;
			const amountOfEnabledUnwantedRecommendations = Object.keys(enabledUnwantedRecommendations).length;
			const amountOfUnfulfilledRecommendations = Object.keys(unfulfilledRecommendations).length;

			logger.appendLine(``);
			logger.appendLine(`Summary:`);
			logger.appendLine(`Project contains ${amountOfUnwantedRecommendations} unwanted extensions and ${amountOfRecommendations} recommended extensions.`);

			if (amountOfAffectedExtensions > 0) {
				logger.appendLine(`${amountOfEnabledUnwantedRecommendations} unwanted extensions are still enabled.`);
				logger.appendLine(`${amountOfUnfulfilledRecommendations} recommendations are not fulfilled.`);

				// Show a summary for the user about the findings
				progress.report({ increment: 100, message: `Found ${amountOfAffectedExtensions} extensions to check!` });
				const result = await isConfirm("Display affected extensions?", "Do you want to display the affected extensions?\nUnwanted extensions should be disabled, recommended extensions should be installed in a matching version.\nYou need to do this manually.");
				if (result) {
					showExtensionsInMarketplaceSearch(affectedExtensionIds);
				}
			} else {
				// Checked, all unwanted extensions are disabled and all recommendations are fulfilled
				progress.report({ increment: 100, message: `Done ✔️` });
				logger.appendLine(`All unwanted extensions are disabled and all recommendations are fulfilled.`);
			}

			// Wait a bit until we resolve the progress indicator Notification
			await new Promise(resolveWaiting => setTimeout(resolveWaiting, 5000));
			resolve();
		});

	});
}


// This method is called when your extension is deactivated
export function deactivate() { }
