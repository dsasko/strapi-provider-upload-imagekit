const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { Readable } = require('node:stream');

const sdkPath = require.resolve('@imagekit/nodejs');

let clientOptions;
let uploadImpl;
let deleteImpl;
let logs;

const realSdk = require('@imagekit/nodejs');

class FakeImageKit {
    static toFile = realSdk.toFile;

    constructor(options) {
        clientOptions = options;
        this.files = {
            upload: args => uploadImpl(args),
            delete: id => deleteImpl(id),
        };
    }
}

require.cache[sdkPath] = {
    id: sdkPath,
    filename: sdkPath,
    loaded: true,
    exports: FakeImageKit,
};

const provider = require(path.join(__dirname, '..', 'lib'));

beforeEach(() => {
    clientOptions = undefined;
    uploadImpl = async () => ({ fileId: 'abc', url: 'https://ik.imagekit.io/x/file.png' });
    deleteImpl = async () => {};
    logs = { info: [], warn: [], error: [] };
    global.strapi = {
        log: {
            info: message => logs.info.push(message),
            warn: message => logs.warn.push(message),
            error: message => logs.error.push(message),
        },
    };
});

test('passes the configured private key to the ImageKit client', () => {
    provider.init({ privateKey: 'private_123' });
    assert.strictEqual(clientOptions.privateKey, 'private_123');
});

test('uploads a file and stores url and file id', async () => {
    let received;
    uploadImpl = async args => {
        received = args;
        return { fileId: 'abc', url: 'https://ik.imagekit.io/x/file.png' };
    };
    const file = { hash: 'file_1', ext: '.png', buffer: Buffer.from('data') };

    await provider.init({ params: { folder: '/media' } }).upload(file);

    assert.strictEqual(received.fileName, 'file_1.png');
    assert.strictEqual(received.folder, '/media');
    assert.ok(received.file instanceof File, 'buffer is wrapped in a File');
    assert.strictEqual(await received.file.text(), 'data');
    assert.strictEqual(file.url, 'https://ik.imagekit.io/x/file.png');
    assert.deepStrictEqual(file.provider_metadata, { fileId: 'abc' });
    assert.strictEqual(file.buffer, undefined);
});

test('passes streams to the SDK unchanged', async () => {
    let received;
    uploadImpl = async args => {
        received = args;
        return { fileId: 'abc', url: 'https://ik.imagekit.io/x/file.png' };
    };
    const stream = Readable.from(['data']);

    await provider.init({}).uploadStream({ hash: 'file_1', ext: '.png', stream });

    assert.strictEqual(received.file, stream);
    assert.strictEqual(received.folder, '/');
});

test('rethrows upload errors so Strapi does not save a broken entry', async () => {
    uploadImpl = async () => {
        throw new Error('boom');
    };
    const file = { hash: 'file_1', ext: '.png', buffer: Buffer.from('data') };

    await assert.rejects(provider.init({}).upload(file), { message: 'boom' });
    assert.strictEqual(file.url, undefined);
    assert.match(logs.error[0], /boom/);
});

test('skips deletion when there is no file id', async () => {
    let called = false;
    deleteImpl = async () => {
        called = true;
    };

    await provider.init({}).delete({});

    assert.strictEqual(called, false);
    assert.strictEqual(logs.warn.length, 1);
});

test('treats a 404 on delete as already deleted', async () => {
    deleteImpl = async () => {
        throw Object.assign(new Error('not found'), { status: 404 });
    };

    await provider.init({}).delete({ provider_metadata: { fileId: 'abc' } });

    assert.strictEqual(logs.warn.length, 1);
    assert.strictEqual(logs.error.length, 0);
});

test('logs other delete errors with their message', async () => {
    deleteImpl = async () => {
        throw Object.assign(new Error('server exploded'), { status: 500 });
    };

    await provider.init({}).delete({ provider_metadata: { fileId: 'abc' } });

    assert.match(logs.error[0], /server exploded/);
});
