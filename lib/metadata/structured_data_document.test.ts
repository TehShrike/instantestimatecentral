import { test } from 'node:test'
import * as assert from 'node:assert'
import dufftreeservice from '#companies/dufftreeservice/index.ts'
import { get_structured_data_document } from './structured_data_document.ts'
import { generate_service_json_ld, render_service_metadata_html_snippet } from './generate_service_metadata.ts'

test('get_structured_data_document', () => {
	const json_document = get_structured_data_document('/dufftreeservice/tree_removal.jsonld')

	assert.strictEqual(
		json_document?.content_type,
		'application/ld+json; charset=utf-8',
		'.jsonld path is served as JSON-LD',
	)
	assert.deepStrictEqual(
		JSON.parse(json_document.body),
		generate_service_json_ld({ company: dufftreeservice, service: dufftreeservice.services.tree_removal }),
		'.jsonld body is the JSON-LD priced at request time',
	)

	const html_document = get_structured_data_document('/dufftreeservice/limb_removal.jsonld.html')

	assert.strictEqual(html_document?.content_type, 'text/html; charset=utf-8', '.jsonld.html path is served as HTML')
	assert.strictEqual(
		html_document.body,
		render_service_metadata_html_snippet({
			company: dufftreeservice,
			service: dufftreeservice.services.limb_removal,
		}),
		'.jsonld.html body is the script tag snippet',
	)

	assert.strictEqual(get_structured_data_document('/nope/tree_removal.jsonld'), null, 'unknown company is not found')
	assert.strictEqual(get_structured_data_document('/dufftreeservice/nope.jsonld'), null, 'unknown service is not found')
	assert.strictEqual(
		get_structured_data_document('/constructor/tree_removal.jsonld'),
		null,
		'inherited object property names are not treated as companies',
	)
	assert.strictEqual(
		get_structured_data_document('/dufftreeservice/toString.jsonld'),
		null,
		'inherited object property names are not treated as services',
	)
	assert.strictEqual(
		get_structured_data_document('/dufftreeservice/tree_removal.js'),
		null,
		'other embed assets are not structured data',
	)
	assert.strictEqual(
		get_structured_data_document('/dufftreeservice/nested/tree_removal.jsonld'),
		null,
		'nested paths are not structured data',
	)
})
