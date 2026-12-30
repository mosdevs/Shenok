const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

test('playlist picker exposes every page of lists, supports cancellation and keeps unique voice IDs', async () => {
  const hooks = createHooks();
  const requests = [];
  let replaced;
  const screens = ['HomeScreen', 'SearchScreen', 'PageDetailScreen', 'LibraryScreen', 'ProfileScreen', 'PlayerScreen', 'ScanScreen', 'SettingsScreen', 'PlaylistScreen', 'StoreScreen', 'CreatorScreen', 'EditorialDetailScreen', 'CategoryScreen', 'FeedSectionScreen', 'CollectionScreen', 'NotificationsScreen', 'FiltersScreen'];
  const mocks = Object.fromEntries(screens.map((name) => [`./${name}`, { [name]: name }]));
  const lists = Array.from({ length: 23 }, (_, index) => ({ id: `list-${index}`, name: `فهرست ${index}`, voiceCount: 1 }));
  const { MainApp } = loadTS('src/screens/MainApp.tsx', {
    ...mocks, react: hooks.React, 'react-native': native,
    '../api/client': {
      api: {
        me: async () => null,
        listPlaylists: async (_query, limit, offset) => { requests.push({ limit, offset }); return lists.slice(offset, offset + limit); },
        getPlaylist: async (id) => ({ id, name: id, voices: ['existing', 'voice-new'] }),
        replacePlaylistVoices: async (id, voices) => { replaced = { id, voices }; },
      }, messageFor: (error) => error.message,
    },
    '../demo/DemoPages': { DemoPageScreen: 'DemoPageScreen' },
    '../demo/catalog': { findDemoPage: () => undefined },
    '../components/BottomDock': { BottomDock: 'BottomDock' },
    '../components/ui': { ActionButton: 'ActionButton', InlineMessage: 'InlineMessage' },
    '../content/editorial': { persianNumber: String },
  });
  const render = () => hooks.render(MainApp, { onSignedOut() {} });
  findAll(render(), (item) => item.type === 'HomeScreen')[0].props.onOpenPage('page-1');
  await findAll(render(), (item) => item.type === 'PageDetailScreen')[0].props.onAddToPlaylist('voice-new');
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, true);
  assert.equal(findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel?.startsWith('انتخاب فهرست')).length, 20);
  findAll(render(), (item) => item.type === 'ActionButton' && item.props.label === 'نمایش فهرست‌های بیشتر')[0].props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(requests, [{ limit: 20, offset: 0 }, { limit: 20, offset: 20 }]);
  assert.equal(findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel?.startsWith('انتخاب فهرست')).length, 23);
  findAll(render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel === 'انتخاب فهرست فهرست 22')[0].props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(replaced, { id: 'list-22', voices: ['existing', 'voice-new'] });
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, false);
  await findAll(render(), (item) => item.type === 'PageDetailScreen')[0].props.onAddToPlaylist('voice-next');
  findAll(render(), (item) => item.type === 'Modal')[0].props.onRequestClose();
  assert.equal(findAll(render(), (item) => item.type === 'Modal')[0].props.visible, false);
});
