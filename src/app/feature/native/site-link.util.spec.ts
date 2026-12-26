import { describe, expect, it, vi } from 'vitest';
import { siteLinkPath } from './site-link.util';

describe('siteLinkPath', () => {
	it('keeps the path, query and hash of a website link', () => {
		expect(siteLinkPath('https://trainup.work/theories?topic=nutrition#top')).toBe(
			'/theories?topic=nutrition#top',
		);
	});

	it('ignores other sites, the Google Sign-In return URL and broken URLs', () => {
		expect(siteLinkPath('https://trainup.work.example.com/theories')).toBeNull();
		expect(siteLinkPath('http://trainup.work/theories')).toBeNull();
		expect(siteLinkPath('com.googleusercontent.apps.123-abc:/oauth2callback?code=1')).toBeNull();
		expect(siteLinkPath('not a url')).toBeNull();
	});

	it('works without URL.canParse, which iOS 16 does not have', () => {
		vi.stubGlobal('URL', class extends URL { static override canParse = undefined as never; });
		expect(siteLinkPath('https://trainup.work/theories')).toBe('/theories');
		expect(siteLinkPath('not a url')).toBeNull();
		vi.unstubAllGlobals();
	});
});
