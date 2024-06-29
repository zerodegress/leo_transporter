import { msgs } from '@leojs/utils'

export type ApiResponse<Data> =
  | {
      status: 'ok'
      data: Data
    }
  | {
      status: 'err'
      msg: string
    }

export const fetchMap = async (): Promise<msgs.OccupancyGrid> =>
  fetch('/api/map').then(async res => {
    const apiRes: ApiResponse<msgs.OccupancyGrid> = await res.json()
    switch (apiRes.status) {
      case 'ok':
        return apiRes.data
      case 'err':
        return Promise.reject(new Error(`fetchMap error: ${apiRes.msg}`))
    }
  })
