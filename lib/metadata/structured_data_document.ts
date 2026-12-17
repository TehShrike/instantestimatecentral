import { companies } from '#companies/index.ts'
import type { Service } from '#companies/companies.js'
import object_key_validator from '#lib/validator/object_key_validator.ts'
import { generate_service_json_ld, render_service_metadata_html_snippet } from './generate_service_metadata.ts'

export type StructuredDataDocument = {
	content_type: string
	body: string
}

const company_slug_validator = object_key_validator(companies)

const structured_data_path_pattern =
	/^\/(?<company_slug>[^/]+)\/(?<service_slug>[^/]+)\.jsonld(?<html_extension>\.html)?$/

export const get_structured_data_document = (pathname: string): StructuredDataDocument | null => {
	const path_groups = structured_data_path_pattern.exec(pathname)?.groups

	if (!company_slug_validator.is_valid(path_groups?.company_slug)) {
		return null
	}

	const company = companies[path_groups.company_slug]

	if (!company.service_name_validator.is_valid(path_groups.service_slug)) {
		return null
	}

	const service: Service<any> = company.services[path_groups.service_slug]

	return path_groups.html_extension
		? {
				content_type: 'text/html; charset=utf-8',
				body: render_service_metadata_html_snippet({ company, service }),
			}
		: {
				content_type: 'application/ld+json; charset=utf-8',
				body: JSON.stringify(generate_service_json_ld({ company, service }), null, 2),
			}
}
