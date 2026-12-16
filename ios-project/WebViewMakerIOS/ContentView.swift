import SwiftUI

struct ContentView: View {
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var reloadToken = UUID()

    var body: some View {
        NavigationStack {
            ZStack(alignment: .top) {
                WebView(
                    url: AppConfig.startURL,
                    isLoading: $isLoading,
                    errorMessage: $errorMessage
                )
                .id(reloadToken)
                .ignoresSafeArea(edges: .bottom)

                if isLoading {
                    ProgressView()
                        .progressViewStyle(.linear)
                        .tint(.accentColor)
                }

                if let errorMessage {
                    VStack(spacing: 12) {
                        Image(systemName: "wifi.exclamationmark")
                            .font(.system(size: 36))
                        Text("Unable to load this page")
                            .font(.headline)
                        Text(errorMessage)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                        Button("Try Again") {
                            self.errorMessage = nil
                            reloadToken = UUID()
                        }
                        .buttonStyle(.borderedProminent)
                    }
                    .padding(24)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(.background.opacity(0.96))
                }
            }
            .navigationTitle(AppConfig.appName)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        errorMessage = nil
                        reloadToken = UUID()
                    } label: {
                        Image(systemName: "arrow.clockwise")
                    }
                    .accessibilityLabel("Reload website")
                }
            }
        }
    }
}
