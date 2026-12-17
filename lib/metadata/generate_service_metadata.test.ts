import { test } from 'node:test'
import * as assert from 'node:assert'
import fnum from '#lib/fnum.ts'
import dufftreeservice from '#companies/dufftreeservice/index.ts'
import type { Service } from '#companies/companies.js'
import { for_each, map } from '#lib/array.ts'
import { generate_service_json_ld, render_service_metadata_html_snippet } from './generate_service_metadata.ts'

test('generate_service_json_ld builds valid Schema.org Service markup from each service structured_data_pricing_examples', () => {
	for_each<[string, Service<any>]>(Object.entries(dufftreeservice.services), ([service_slug, service]) => {
		for_each(service.structured_data_pricing_examples, (args, index) => {
			assert.ok(
				service.validator.is_valid(args),
				`${service_slug} structured_data_pricing_examples[${index}] passes service validator`,
			)
		})

		const json_ld = generate_service_json_ld({
			company: dufftreeservice,
			service,
		})

		assert.strictEqual(json_ld['@context'], 'https://schema.org', `${service_slug} uses schema.org context`)
		assert.strictEqual(json_ld['@type'], 'Service', `${service_slug} uses Service @type`)
		assert.strictEqual(json_ld.name, service.service_name, `${service_slug} name matches service_name`)
		assert.strictEqual(
			json_ld.serviceType,
			service.structured_data_service_type,
			`${service_slug} serviceType matches structured_data_service_type`,
		)
		assert.strictEqual(
			json_ld.provider['@type'],
			dufftreeservice.provider_type,
			`${service_slug} provider @type matches company provider_type`,
		)
		assert.strictEqual(
			json_ld.provider['@id'],
			'https://dufftreeservice.com/#business',
			`${service_slug} provider @id links to canonical homepage business entity`,
		)
		assert.strictEqual(json_ld.provider.name, 'Duff Tree Service', `${service_slug} provider name matches company`)
		assert.strictEqual(
			json_ld.provider.url,
			dufftreeservice.structured_data_provider_url,
			`${service_slug} provider url matches company structured_data_provider_url`,
		)
		assert.strictEqual(json_ld.offers['@type'], 'AggregateOffer', `${service_slug} wraps pricing in AggregateOffer`)
		assert.strictEqual(json_ld.offers.priceCurrency, 'USD', `${service_slug} AggregateOffer uses USD`)
		assert.strictEqual(
			json_ld.offers.offerCount,
			service.structured_data_pricing_examples.length,
			`${service_slug} offerCount matches structured_data_pricing_examples length`,
		)

		const numeric_prices = map(json_ld.offers.offers, (offer) => Number(offer.price))
		assert.strictEqual(
			Number(json_ld.offers.lowPrice),
			Math.min(...numeric_prices),
			`${service_slug} lowPrice matches minimum example offer price`,
		)
		assert.strictEqual(
			Number(json_ld.offers.highPrice),
			Math.max(...numeric_prices),
			`${service_slug} highPrice matches maximum example offer price`,
		)

		for_each(json_ld.offers.offers, (offer) => {
			assert.strictEqual(offer['@type'], 'Offer', `${service_slug} item uses Offer @type`)
			assert.strictEqual(offer.priceCurrency, 'USD', `${service_slug} offer uses USD`)
			assert.ok(offer.name.length > 0, `${service_slug} offer has a non-empty name`)
			assert.ok(offer.description.length > 0, `${service_slug} offer has a non-empty description`)
			assert.ok(/^\d+$/.test(offer.price), `${service_slug} offer price is a numeric string`)
		})
	})
})

test('render_service_metadata_html_snippet outputs a copy-pasteable JSON-LD script tag and escapes closing tags', () => {
	const snippet = render_service_metadata_html_snippet({
		company: dufftreeservice,
		service: dufftreeservice.services.tree_removal,
	})

	assert.ok(snippet.startsWith('<script type="application/ld+json">\n'), 'snippet starts with JSON-LD script open tag')
	assert.ok(snippet.endsWith('\n</script>\n'), 'snippet ends with script closing tag')

	const json_body = snippet.slice('<script type="application/ld+json">\n'.length, -'\n</script>\n'.length)
	const parsed = JSON.parse(json_body)

	assert.strictEqual(parsed['@type'], 'Service', 'embedded JSON parses cleanly as Service JSON-LD')
	assert.strictEqual(
		parsed.offers.offers.length,
		dufftreeservice.services.tree_removal.structured_data_pricing_examples.length,
		'embedded JSON contains all example offers',
	)

	const dangerous_snippet = render_service_metadata_html_snippet({
		company: {
			company_name: 'Test </script> Co',
			structured_data_provider_url: 'https://example.com',
			provider_type: 'Plumber',
		},
		service: {
			service_name: 'Test Service',
			structured_data_service_type: 'Test Service',
			pricing: ({ size }: { size: 'small' | 'large' }) => {
				const price = fnum(size === 'small' ? '100' : '200')
				return {
					original_price: price,
					rounded_original_price: price,
					price_after_inflation: price,
					rounded_price_after_inflation: price,
				}
			},
			validator: {
				is_valid: (input): input is { size: 'small' | 'large' } =>
					typeof input === 'object' && input !== null && 'size' in input,
				get_messages: () => [],
			},
			render_html: () => '',
			default_pricing_args: { size: 'small' },
			structured_data_pricing_examples: [{ size: 'large' }, { size: 'small' }],
			structured_data_example_argument_descriptions: ({ size }) => ({ name: size, description: `Size ${size}` }),
		},
	})

	assert.ok(
		dangerous_snippet.includes('"@type": "Plumber"'),
		'uses company provider_type rather than hardcoding a provider type',
	)

	assert.strictEqual(
		dangerous_snippet.match(/<\/script>/g)?.length,
		1,
		'escapes </ sequences inside JSON so only the real closing script tag exists',
	)
	assert.ok(
		dangerous_snippet.includes('"https://example.com/#business"'),
		'normalizes trailing slash when building @id from structured_data_provider_url',
	)
	assert.ok(
		dangerous_snippet.includes('"lowPrice": "100"') && dangerous_snippet.includes('"highPrice": "200"'),
		'computes lowPrice and highPrice regardless of structured_data_pricing_examples ordering',
	)
})
