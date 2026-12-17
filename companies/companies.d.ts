import type { FinancialNumber } from 'financial-number'
import type { Validator, InferValidator } from '#lib/validator/json_validator.ts'
import type { SchemaProviderType } from '#lib/metadata/provider_type.ts'
import type { NonEmptyArray } from '#lib/array.ts'

export type PricingResult = {
	original_price: FinancialNumber
	rounded_original_price: FinancialNumber
	price_after_inflation: FinancialNumber
	rounded_price_after_inflation: FinancialNumber
}

export type PricingFunction<Args> = (args: Args) => PricingResult

export type OfferDescription = {
	name: string
	description: string
}

export type Service<EstimateArgs> = {
	pricing: PricingFunction<EstimateArgs>
	validator: Validator<EstimateArgs>
	service_name: string
	structured_data_service_type: string
	render_html: (estimate_arguments: EstimateArgs) => string
	default_pricing_args: EstimateArgs
	structured_data_pricing_examples: NonEmptyArray<EstimateArgs>
	structured_data_example_argument_descriptions: (estimate_arguments: EstimateArgs) => OfferDescription
}

export type ServiceNameToService<ServiceName extends string, ServiceArgs> = {
	[service_name in ServiceName]: Service<ServiceArgs>
}

export type EstimateArguments<TargetService extends Service<any>> = InferValidator<TargetService['validator']>

export type Company<
	ServiceName extends string,
	Services extends {
		[service_name in ServiceName]: Service<any>
	},
	ContactForm,
> = {
	services: Services
	service_name_validator: Validator<ServiceName>
	company_name: string
	structured_data_provider_url: string
	provider_type: SchemaProviderType
	recipient_email_address: string | string[]
	contact_validator: Validator<ContactForm>
	render_subject: <SN extends ServiceName>(service: Services[SN], price: PricingResult) => string
	render_html: <EstimateArgs>({
		service,
		contact,
		price,
		estimate_arguments,
	}: {
		service: Service<EstimateArgs>
		contact: ContactForm
		price: PricingResult
		estimate_arguments: EstimateArgs
	}) => string
}

export type DomainNameToCompany = {
	[domain_name: string]: Company<string, any, any>
}
