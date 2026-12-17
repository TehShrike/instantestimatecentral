import type { FinancialNumber } from 'financial-number'
import type { Company, Service } from '#companies/companies.js'
import type { SchemaProviderType } from './provider_type.ts'
import { for_each, map } from '#lib/array.ts'

export type SchemaOffer = {
	'@type': 'Offer'
	name: string
	description: string
	price: string
	priceCurrency: 'USD'
}

export type SchemaServiceJsonLd = {
	'@context': 'https://schema.org'
	'@type': 'Service'
	name: string
	serviceType: string
	provider: {
		'@type': SchemaProviderType
		'@id': string
		name: string
		url: string
	}
	offers: {
		'@type': 'AggregateOffer'
		priceCurrency: 'USD'
		lowPrice: string
		highPrice: string
		offerCount: number
		offers: SchemaOffer[]
	}
}

const build_business_id = (structured_data_provider_url: string): string =>
	structured_data_provider_url.endsWith('/')
		? `${structured_data_provider_url}#business`
		: `${structured_data_provider_url}/#business`

const get_price_bounds = (prices: FinancialNumber[]): { low_price: FinancialNumber; high_price: FinancialNumber } => {
	let low_price = prices[0]!
	let high_price = prices[0]!

	for_each(prices.slice(1), (price) => {
		if (price.lt(low_price)) {
			low_price = price
		}
		if (price.gt(high_price)) {
			high_price = price
		}
	})

	return { low_price, high_price }
}

export const generate_service_json_ld = ({
	company,
	service,
}: {
	company: Pick<Company<any, any, any>, 'company_name' | 'structured_data_provider_url' | 'provider_type'>
	service: Service<any>
}): SchemaServiceJsonLd => {
	if (service.structured_data_pricing_examples.length === 0) {
		throw new Error(`Service "${service.service_name}" must define at least one structured_data_pricing_examples entry`)
	}

	const evaluated_examples = map(service.structured_data_pricing_examples, (args) => ({
		args,
		price: service.pricing(args).rounded_price_after_inflation,
	}))

	const { low_price, high_price } = get_price_bounds(map(evaluated_examples, ({ price }) => price))

	const offers: SchemaOffer[] = map(evaluated_examples, ({ args, price }) => {
		const { name, description } = service.structured_data_example_argument_descriptions(args)

		return {
			'@type': 'Offer',
			name,
			description,
			price: price.toString(0),
			priceCurrency: 'USD',
		}
	})

	return {
		'@context': 'https://schema.org',
		'@type': 'Service',
		name: service.service_name,
		serviceType: service.structured_data_service_type,
		provider: {
			'@type': company.provider_type,
			'@id': build_business_id(company.structured_data_provider_url),
			name: company.company_name,
			url: company.structured_data_provider_url,
		},
		offers: {
			'@type': 'AggregateOffer',
			priceCurrency: 'USD',
			lowPrice: low_price.toString(0),
			highPrice: high_price.toString(0),
			offerCount: offers.length,
			offers,
		},
	}
}

export const render_service_metadata_html_snippet = (params: {
	company: Pick<Company<any, any, any>, 'company_name' | 'structured_data_provider_url' | 'provider_type'>
	service: Service<any>
}): string => {
	const escaped_json = JSON.stringify(generate_service_json_ld(params), null, 2).replaceAll('</', '<\\/')

	return `<script type="application/ld+json">\n${escaped_json}\n</script>\n`
}
