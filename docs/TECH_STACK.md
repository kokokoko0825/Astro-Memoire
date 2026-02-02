# Astro-Memoire 技術スタック

## 概要

本ドキュメントでは、Astro-Memoireの開発に使用する技術スタックと、その選定理由を説明します。

---

## 技術選定方針

| 観点 | 方針 |
|------|------|
| **開発効率** | 個人開発のため、クロスプラットフォーム対応を優先 |
| **パフォーマンス** | 星空レンダリングは性能要件が厳しいため、早期検証必須 |
| **保守性** | ドキュメントが豊富で、コミュニティが活発な技術を選択 |
| **コスト** | 無料枠・オープンソースを優先 |

---

## フロントエンド

### コアフレームワーク

| 技術 | バージョン | 選定理由 |
|------|-----------|---------|
| **React Native** | 0.73+ | iOS/Android同時対応、豊富なエコシステム |
| **Expo** | SDK 50+ | 開発効率向上、EASビルド、OTAアップデート |
| **TypeScript** | 5.x | 型安全性、開発体験向上 |

### 描画・UI

| 技術 | 用途 | 備考 |
|------|------|------|
| **React Native Skia** | 星空2D描画 | GPU描画、高パフォーマンス |
| **React Native Reanimated** | アニメーション | 滑らかな画面遷移 |
| **Expo Router** | ルーティング | ファイルベース、シンプル |
| **NativeWind** | スタイリング | TailwindCSS互換 |
| **Lucide React Native** | アイコン | 軽量、豊富なアイコン |

### センサー・カメラ

| 技術 | 用途 | プラットフォーム |
|------|------|-----------------|
| **expo-sensors** | ジャイロ・加速度・磁力計 | iOS / Android / Web |
| **expo-location** | GPS位置情報 | iOS / Android / Web |
| **expo-camera** | ARカメラモード | iOS / Android |

### 状態管理・データ

| 技術 | 用途 | 選定理由 |
|------|------|---------|
| **Zustand** | グローバル状態 | シンプル、軽量、TypeScript親和性 |
| **TanStack Query** | API状態・キャッシュ | 自動リフェッチ、キャッシュ管理 |
| **MMKV** | ローカルストレージ | AsyncStorageより10倍高速 |
| **expo-sqlite** | 恒星カタログDB | 大規模データ、SQL対応 |

---

## 天体計算

### ライブラリ

| 技術 | 用途 | 備考 |
|------|------|------|
| **astronomy-engine** | 惑星・月・太陽の位置計算 | 高精度、依存なし、オフライン対応 |
| **satellite.js** | 人工衛星軌道計算（SGP4） | TLEからの軌道予測 |
| **カスタム実装** | 恒星座標変換 | 赤道座標 → 地平座標 |

### 座標変換フロー

```typescript
// 座標変換の流れ
1. 恒星カタログ（赤経・赤緯 J2000.0）
   ↓
2. 歳差・章動補正（現在日時へ）※推奨
   ↓
3. 時角計算（恒星時 - 赤経）
   ↓
4. 地平座標変換（方位・高度）
   ↓
5. 画面座標への投影
```

### 早期検証項目

| 検証項目 | 目的 | 判定基準 |
|----------|------|----------|
| Skia描画性能 | 9,000星を60fps描画 | iPhone SE 2nd genで30fps以上 |
| センサー精度 | ジャイロ+コンパス組み合わせ | 方位誤差 ±5度以内 |
| 座標変換精度 | 赤道座標→地平座標 | 既知の天体と目視一致 |
| astronomy-engine互換性 | React Native環境 | 全APIが動作 |

---

## バックエンド

### 課金検証（RevenueCat）

| 項目 | 内容 |
|------|------|
| **サービス** | RevenueCat |
| **選定理由** | 課金検証を委任、自前バックエンド不要 |
| **無料枠** | 月間$2,500収益まで無料 |
| **SDK** | purchases-react-native |

**RevenueCat採用の利点**:
- App Store / Google Play のレシート検証を自動化
- 購読状態のサーバーサイド管理
- 分析ダッシュボード付属
- Cloud Functions 構築不要

### 通知（Firebase、オプション）

| サービス | 用途 | 必須/任意 |
|----------|------|----------|
| **Firebase Cloud Messaging** | プッシュ通知 | 任意（Phase 3） |
| **Cloud Functions** | 通知スケジューリング | 任意（Phase 3） |

> **方針**: MVPでは Firebase を使用せず、Phase 3 の通知機能実装時に導入を検討。

### 分析（オプション）

| サービス | 用途 | プライバシー対応 |
|----------|------|-----------------|
| **Expo Analytics** | 基本分析 | 位置情報含めない |
| **Firebase Analytics** | 詳細分析 | 同意フロー必須 |

---

## 外部API

### 衛星追跡

| API | 用途 | 認証 | 料金 | 可用性 |
|-----|------|------|------|--------|
| **Celestrak** | TLEデータ取得 | 不要 | 無料 | 高 |
| **Open Notify API** | ISS現在位置 | 不要 | 無料 | 高 |

### Artemis（条件付き）

| API | 用途 | 備考 |
|-----|------|------|
| **NASA Open API** | Artemis情報 | ミッション時のみ使用、レート制限 1,000/時 |

> **リスク対策**: Artemis API は不安定のため、ミッションなし時は機能を完全に無効化。API障害時はエラー表示して他機能に影響を与えない設計。

### 補助データ

| API | 用途 | 必須/任意 |
|-----|------|----------|
| **Open-Meteo** | 天気情報（観測条件） | 任意 |

---

## データソース

### 恒星カタログ

**HYG Database v3** を使用

| 項目 | MVP版 | フル版 |
|------|-------|--------|
| 恒星数 | 約9,000個 | 約120,000個 |
| 等級 | 6等級まで（肉眼可視） | 9等級まで |
| データサイズ | 約500KB | 約5MB |
| 提供形態 | 無料版 | プレミアム版 |
| ライセンス | CC BY-SA 2.5 | CC BY-SA 2.5 |

### 星座データ

| データ | ソース | 形式 |
|--------|--------|------|
| 星座境界 | IAU公式 | JSON |
| 星座ライン | Stellarium準拠 | JSON |
| 星座名（日英） | カスタム作成 | JSON |

---

## オフライン対応

### キャッシュ戦略

| データ | 保存場所 | 有効期限 |
|--------|----------|----------|
| 恒星カタログ | SQLite | 無期限 |
| 星座データ | バンドル | 無期限 |
| TLEデータ | SQLite | 7日間 |
| 課金状態 | MMKV | 24時間 |
| ユーザー設定 | MMKV | 無期限 |

### TLEキャッシュの運用

```typescript
// TLE更新ロジック
const TLE_CACHE_DAYS = 7;

async function updateTLEIfNeeded() {
  const cachedAt = await getTLECacheTimestamp();
  const daysSinceUpdate = daysSince(cachedAt);
  
  if (daysSinceUpdate >= 1 && isOnline()) {
    // 1日以上経過 & オンライン → 更新
    await fetchAndCacheTLE();
  } else if (daysSinceUpdate >= TLE_CACHE_DAYS) {
    // 7日以上経過 → 衛星追跡を無効化
    disableSatelliteTracking('TLEデータが古いため衛星追跡を停止しました');
  }
}
```

---

## Web版対応

### センサーフォールバック

```typescript
// Web版のセンサー対応
const useSensorFallback = () => {
  const [isSupported, setIsSupported] = useState(true);
  
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Device Orientation API対応チェック
      if (!window.DeviceOrientationEvent) {
        setIsSupported(false);
      }
      // iOS 13+はパーミッション要求が必要
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        // パーミッションダイアログを表示
      }
    }
  }, []);
  
  return { isSupported };
};
```

### フォールバックUI

| 機能 | 対応状況 | フォールバック |
|------|----------|---------------|
| ジャイロ連動 | Device Orientation API | ドラッグ/スワイプで手動回転 |
| ARカメラ | getUserMedia | 機能無効化 + メッセージ表示 |
| プッシュ通知 | 非対応 | 機能提供なし |
| ウィジェット | 非対応 | 機能提供なし |

---

## 開発ツール

### 開発環境

| ツール | 用途 |
|--------|------|
| **VS Code / Cursor** | エディタ |
| **Expo Go** | 開発中のプレビュー |
| **EAS Build** | クラウドビルド |
| **EAS Submit** | ストア提出 |

### コード品質

| ツール | 用途 |
|--------|------|
| **ESLint** | リンター |
| **Prettier** | フォーマッター |
| **TypeScript** | 型チェック |
| **Vitest** | ユニットテスト |
| **Maestro** | E2Eテスト |

### CI/CD

| ツール | 用途 |
|--------|------|
| **GitHub Actions** | CI/CD パイプライン |
| **EAS Update** | OTAアップデート配信 |

---

## プロジェクト構成

```
astro-memoire/
├── app/                      # Expo Router ページ
│   ├── (tabs)/               # タブナビゲーション
│   │   ├── index.tsx         # スカイビュー（メイン）
│   │   ├── ar.tsx            # ARモード（Phase 3）
│   │   └── satellites.tsx    # 衛星一覧（Phase 3）
│   ├── settings.tsx          # 設定
│   ├── search.tsx            # 検索（Phase 2）
│   ├── celestial/[id].tsx    # 天体詳細（Phase 2）
│   └── _layout.tsx           # ルートレイアウト
├── components/
│   ├── sky/                  # 星空描画関連
│   │   ├── SkyCanvas.tsx     # Skiaキャンバス
│   │   ├── StarRenderer.tsx  # 恒星描画
│   │   ├── ConstellationLines.tsx
│   │   ├── PlanetMarker.tsx  # Phase 2
│   │   └── SatelliteMarker.tsx # Phase 3
│   ├── ui/                   # 共通UIコンポーネント
│   │   ├── Button.tsx
│   │   ├── SearchBar.tsx
│   │   └── DirectionIndicator.tsx
│   └── ...
├── lib/
│   ├── astronomy/            # 天体計算
│   │   ├── coordinates.ts    # 座標変換
│   │   ├── sidereal.ts       # 恒星時計算
│   │   ├── planets.ts        # 惑星計算（Phase 2）
│   │   └── satellites.ts     # 衛星軌道計算（Phase 3）
│   ├── sensors/              # センサー処理
│   │   ├── orientation.ts    # 方位検出
│   │   ├── calibration.ts    # キャリブレーション
│   │   └── fallback.ts       # Web用フォールバック
│   ├── api/                  # 外部API
│   │   ├── celestrak.ts      # TLE取得
│   │   └── openNotify.ts     # ISS位置
│   └── db/                   # ローカルDB
│       ├── stars.ts          # 恒星データアクセス
│       ├── constellations.ts
│       └── satellites.ts     # Phase 3
├── hooks/                    # カスタムフック
│   ├── useOrientation.ts     # センサー統合
│   ├── useStars.ts           # 可視恒星取得
│   ├── useSkyPosition.ts     # 天体位置計算
│   └── useSatellites.ts      # Phase 3
├── store/                    # Zustand ストア
│   ├── settings.ts           # ユーザー設定
│   ├── app.ts                # アプリ状態
│   └── premium.ts            # 課金状態（Phase 4）
├── assets/
│   ├── data/                 # 静的データ
│   │   ├── stars-6mag.json   # MVP用恒星カタログ
│   │   ├── constellations.json
│   │   └── star-names.json
│   └── images/
├── i18n/                     # 多言語対応
│   ├── ja.json
│   └── en.json
└── scripts/                  # ビルド・データ生成スクリプト
    ├── generate-star-db.ts
    └── update-tle.ts
```

---

## パフォーマンス最適化

### 星空レンダリング

| 技術 | 説明 |
|------|------|
| **LOD（Level of Detail）** | ズームに応じて表示星数を調整 |
| **Frustum Culling** | 画面外の星は描画スキップ |
| **空間インデックス** | Quadtreeで高速な可視判定 |
| **GPU描画** | Skiaでハードウェアアクセラレーション |

### センサー処理

| 技術 | 説明 |
|------|------|
| **ローパスフィルタ** | ノイズ除去で滑らかな動き |
| **適応的更新** | 静止時は更新頻度を下げる |
| **バッチ処理** | 複数センサーの値を一括処理 |

### メモリ最適化

| 技術 | 説明 |
|------|------|
| **遅延ロード** | 必要時にのみ星データをメモリに展開 |
| **キャッシュ制限** | LRUでメモリ使用量を制限 |
| **画像最適化** | WebP形式、適切なサイズ |

---

## セキュリティ考慮事項

| 対象 | 対策 |
|------|------|
| APIキー | 環境変数管理（expo-constants） |
| 位置情報 | 端末内のみ使用、サーバー未送信 |
| 課金情報 | RevenueCat + App Store / Google Play に委任 |
| 通信 | HTTPS必須 |
| ローカルデータ | MMKV暗号化オプション使用 |

---

## 今後の技術的検討事項

| 技術 | 用途 | 検討タイミング |
|------|------|---------------|
| **React Three Fiber** | 3D星空表示 | 将来拡張 |
| **Metal / Vulkan** | ネイティブ描画 | パフォーマンス問題発生時 |
| **ML Kit** | 星座自動認識 | 将来拡張 |
| **ARKit / ARCore** | 高度なAR体験 | 将来拡張 |
