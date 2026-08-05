import { ExtensionContext, window, extensions } from 'vscode';
import { updateMessages } from './config/releaseMessages.conf';
import { getUpdateMessage } from './core';
import { logger } from './extension';

export function checkUpdateNotification(context: ExtensionContext) {
  logger.appendLine('');
  logger.appendLine('Checking for extension updates...');

  const previousVersion = context.globalState.get<string>('version');
  const currentVersion = extensions.getExtension('soulcode.vscode-unwanted-extensions')?.packageJSON.version;

  logger.appendLine(`Previous version: ${previousVersion}`);
  logger.appendLine(`Current version: ${currentVersion}`);
  logger.appendLine('');

  if (previousVersion !== currentVersion) {
    // The extension has been updated, check if the new version has a different message than the previous one
    const message = getUpdateMessage(previousVersion, currentVersion, updateMessages);
    if (message) {
      window.showInformationMessage(`Updated to version ${currentVersion}: ${message}`);
    }

    // Store the current version
    context.globalState.update('version', currentVersion);
  }
}