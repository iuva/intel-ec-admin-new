


const getDMRInfo = (data) => {
  if (data && data.dmr_config) {
    return data.dmr_config
  }
  return data || {}
}

export {
  getDMRInfo
}
