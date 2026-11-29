/**
 * YouTube tvOS (Apple TV) 专用去广告脚本
 * 适用接口：www.youtube.com/youtubei/v1/(player|browse|next|search)
 */

const body = $response.body;

// 1. 仅处理非空且以 JSON 对象开头的响应，防止误伤二进制流导致断网
if (!body || !body.trim().startsWith("{")) {
  $done({});
} else {
  try {
    const obj = JSON.parse(body);
    let modified = false;

    // 2. 清理播放接口 (/player) 中的片头、片中、片尾广告配置
    const playerAdKeys = [
      "adPlacements",
      "playerAds",
      "adSlots",
      "adBreakHeartbeatParams"
    ];
    for (const key of playerAdKeys) {
      if (key in obj) {
        delete obj[key];
        modified = true;
      }
    }

    // 3. 递归清理首页与推荐流 (/browse, /next, /search) 中的推广卡片
    const adRenderers = new Set([
      "adSlotRenderer",
      "promotedSparklesWebRenderer",
      "promotedVideoRenderer",
      "actionCompanionAdRenderer",
      "displayAdRenderer",
      "inFeedAdLayoutRenderer"
    ]);

    function stripFeedAds(node) {
      if (!node || typeof node !== "object") return;

      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0; i--) {
          const item = node[i];
          if (item && typeof item === "object") {
            const hasAd = Object.keys(item).some((k) => adRenderers.has(k));
            if (hasAd) {
              node.splice(i, 1);
              modified = true;
              continue;
            }
            stripFeedAds(item);
          }
        }
      } else {
        for (const key of Object.keys(node)) {
          if (adRenderers.has(key)) {
            delete node[key];
            modified = true;
          } else {
            stripFeedAds(node[key]);
          }
        }
      }
    }

    // 仅在存在 contents 或 onResponseReceivedActions 时执行列表过滤，节省 tvOS 内存
    if (obj.contents || obj.onResponseReceivedActions || obj.continuationContents) {
      stripFeedAds(obj);
    }

    if (modified) {
      $done({ body: JSON.stringify(obj) });
    } else {
      $done({});
    }
  } catch (e) {
    // 任何异常直接原样放行，确保不断网
    $done({});
  }
}