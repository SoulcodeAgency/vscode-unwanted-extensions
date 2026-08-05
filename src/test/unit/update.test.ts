/* eslint-disable @typescript-eslint/naming-convention */
import * as assert from 'assert';
import { getUpdateMessage } from '../../core';

suite('getUpdateMessage', () => {
    const messages = {
        '1.2.0': 'New feature: version ranges.',
        '1.2.1': 'New feature: version ranges.',
        '1.2.3': 'Fix: output channel.',
    };

    test('returns the message for a fresh install with a message for the current version', () => {
        assert.strictEqual(getUpdateMessage(undefined, '1.2.3', messages), 'Fix: output channel.');
    });

    test('returns the message when updating to a version with a new message', () => {
        assert.strictEqual(getUpdateMessage('1.2.1', '1.2.3', messages), 'Fix: output channel.');
    });

    test('returns undefined when the version did not change', () => {
        assert.strictEqual(getUpdateMessage('1.2.3', '1.2.3', messages), undefined);
    });

    test('returns undefined when the new version has no message', () => {
        assert.strictEqual(getUpdateMessage('1.2.3', '1.2.4', messages), undefined);
    });

    test('returns undefined when the new version has the same message as the previous one', () => {
        assert.strictEqual(getUpdateMessage('1.2.0', '1.2.1', messages), undefined);
    });

    test('returns undefined when the current version is unknown', () => {
        assert.strictEqual(getUpdateMessage('1.2.3', undefined, messages), undefined);
    });
});
