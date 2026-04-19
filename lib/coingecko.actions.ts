'use server'

import qs from 'query-string'

const BASE_URL = process.env.COINGECKO_BASE_URL
const API_KEY = process.env.COINGECKO_API_KEY

if (!BASE_URL) throw new Error('Could not get base url')
if (!API_KEY) throw new Error('Could not get api key')

export async function fetcher<T>(
	endpoint: string,
	params?: QueryParams,
	revalidate = 60,
): Promise<T> {
	const url = qs.stringifyUrl(
		{
			url: `${BASE_URL?.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`,
			query: params,
		},
		{ skipEmptyString: true, skipNull: true },
	)

	const response = await fetch(url, {
		headers: {
			'x-cg-pro-api-key': API_KEY,
			'Content-Type': 'application/json',
		} as Record<string, string>,
		next: { revalidate },
	})

	if (!response.ok) {
		let errorBody: CoinGeckoErrorBody | unknown = {}

		try {
			errorBody = await response.json()
		} catch {
			errorBody = { message: 'Failed to parse error body' }
		}

		console.error('❌ CoinGecko API Error', {
			url,
			status: response.status,
			statusText: response.statusText,
			params,
			errorBody,
		})

		throw new Error(
			`API Error: ${response.status}: ${
				(errorBody as any)?.error || response.statusText
			}`,
		)
	}

	return response.json()
}

export async function getPools(
	id: string,
	network?: string | null,
	contractAddress?: string | null,
): Promise<PoolData> {
	const fallback: PoolData = {
		id: '',
		address: '',
		name: '',
		network: '',
	}

	if (network && contractAddress) {
		try {
			const poolData = await fetcher<{ data: PoolData[] }>(
				`/onchain/networks/${network}/tokens/${contractAddress}/pools`,
			)

			return poolData.data?.[0] ?? fallback
		} catch (error) {
			console.log(error)
			return fallback
		}
	}

	try {
		const poolData = await fetcher<{ data: PoolData[] }>(
			'/onchain/search/pools',
			{ query: id },
		)

		return poolData.data?.[0] ?? fallback
	} catch {
		return fallback
	}
}
