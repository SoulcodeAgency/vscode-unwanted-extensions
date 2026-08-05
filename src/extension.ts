// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { ExtensionContext } from 'vscode';
import { Configs } from './types';
import { evaluateUnwantedExtensions, InstalledExtension } from './core';
import { getExtensionsJson, isConfirm, showExtensionsInMarketplaceSearch } from './utils';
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

async function checkingExtensions(context: ExtensionContext, verbose = false) {
	logger.appendLine('');
	const currentTime = new Date().toLocaleString();
	logger.appendLine(`###`);
	logger.appendLine(`### Checking... ###`);
	logger.appendLine(`### @ ${currentTime}`);
	logger.appendLine(`###`);
	logger.appendLine('');

	// Get the extensions.json content
	const configuration: Configs = await getExtensionsJson(verbose);

	// Make sure, that the unwantedRecommendations is defined, otherwise we have nothing to do
	let amountOfUnwantedRecommendations = configuration.unwantedRecommendations?.length ?? 0;
	if (amountOfUnwantedRecommendations === 0) {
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

			// Only enabled extensions are part of vscode.extensions.all
			const installedExtensions: InstalledExtension[] = vscode.extensions.all.map(extension => ({
				id: extension.id,
				displayName: extension.packageJSON.displayName,
				version: extension.packageJSON.version,
			}));
			// Progress is already on 25, define the rest for every extension
			let progressStep = 75 / amountOfUnwantedRecommendations;

			// Collect all unwanted extensions which are still enabled
			const findings = evaluateUnwantedExtensions(configuration.unwantedRecommendations, installedExtensions, {
				log: line => logger.appendLine(line),
				onEntry: entry => progress.report({ increment: progressStep, message: entry + "..." }),
			});

			// Go over all enabled unwanted extensions and show warnings
			findings.map(async ({ id, message }) => {
				// Allow the user to click a single extension to verify in the extension marketplace
				const data = await vscode.window.showWarningMessage(message, { title: 'Show', value: 'show' },);
				if (data?.value === "show") {
					showExtensionsInMarketplaceSearch([id]);
				}
			});

			const enabledUnwantedRecommendationIds = findings.map(finding => finding.id);
			const amountOfEnabledUnwantedRecommendations = enabledUnwantedRecommendationIds.length;
			logger.appendLine(``);
			logger.appendLine(`Summary:`);
			logger.appendLine(`Project contains ${amountOfUnwantedRecommendations} unwanted extensions.`);

			if (amountOfEnabledUnwantedRecommendations > 0) {
				logger.appendLine(`${amountOfEnabledUnwantedRecommendations} are still enabled.`);

				// Show a summary for the user about enabled unwanted extensions
				progress.report({ increment: 100, message: `Found ${amountOfEnabledUnwantedRecommendations} enabled unwanted extensions!` });
				const result = await isConfirm("Display unwanted extensions?", "Do you want to display the unwanted extensions?\nIt's recommended to disable them for this workspace.\nYou need to do this manually.");
				if (result) {
					showExtensionsInMarketplaceSearch(enabledUnwantedRecommendationIds);
				}
			} else {
				// Checked, all unwanted extensions are disabled
				progress.report({ increment: 100, message: `Done ✔️` });
				logger.appendLine(`All unwanted extensions are disabled.`);
			}

			// Wait a bit until we resolve the progress indicator Notification
			await new Promise(resolveWaiting => setTimeout(resolveWaiting, 5000));
			resolve();
		});

	});
}


// This method is called when your extension is deactivated
export function deactivate() { }
