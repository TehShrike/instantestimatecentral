import type { FinancialNumber } from 'financial-number'
import type { Company, Service } from '#companies/companies.js'
import type { SchemaProviderType } from './provider_type.ts'
import { map } from '#lib/array.ts'
import { greatest_of, least_of } from '#lib/fnum.ts'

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

type StructuredDataCompany = Pick<
	Company<string, any, any>,
	'company_name' | 'structured_data_provider_url' | 'provider_type'
>

type ServiceJsonLdArguments<EstimateArgs> = {
	company: StructuredDataCompany
	service: Service<EstimateArgs>
}

type EvaluatedExample<EstimateArgs> = {
	args: EstimateArgs
	price: FinancialNumber
}

const build_business_id = (structured_data_provider_url: string): string =>
	structured_data_provider_url.endsWith('/')
		? `${structured_data_provider_url}#business`
		: `${structured_data_provider_url}/#business`

export const generate_service_json_ld = <EstimateArgs>({
	company,
	service,
}: ServiceJsonLdArguments<EstimateArgs>): SchemaServiceJsonLd => {
	const evaluate_example = (args: EstimateArgs): EvaluatedExample<EstimateArgs> => ({
		args,
		price: service.pricing(args).rounded_price_after_inflation,
	})

	const [first_example, ...other_examples] = service.structured_data_pricing_examples
	const first_evaluated_example = evaluate_example(first_example)
	const other_evaluated_examples = map(other_examples, evaluate_example)
	const other_prices = map(other_evaluated_examples, ({ price }) => price)

	const offers = map(
		[first_evaluated_example, ...other_evaluated_examples],
		({ args, price }): SchemaOffer => ({
			'@type': 'Offer',
			...service.structured_data_example_argument_descriptions(args),
			price: price.toString(0),
			priceCurrency: 'USD',
		}),
	)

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
			lowPrice: least_of(first_evaluated_example.price, ...other_prices).toString(0),
			highPrice: greatest_of(first_evaluated_example.price, ...other_prices).toString(0),
			offerCount: offers.length,
			offers,
		},
	}
}

export const render_service_metadata_html_snippet = <EstimateArgs>(
	params: ServiceJsonLdArguments<EstimateArgs>,
): string => {
	const escaped_json = JSON.stringify(generate_service_json_ld(params), null, 2).replaceAll('</', '<\\/')

	return `<script type="application/ld+json">\n${escaped_json}\n</script>\n`
}
