import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui

// One icon per web app that has something unread. Takes no room when nothing
// does. Service.qml decides what is shown.
BarWidget {
  id: root
  moduleName: "ambarisch.unread-apps"
  implicitWidth: grid.implicitWidth
  implicitHeight: grid.implicitHeight
  visible: items.length > 0

  readonly property var service: bar && bar.shell && typeof bar.shell.serviceFor === "function"
    ? bar.shell.serviceFor(moduleName) : null
  // [{ key, name, count, icon }]
  property var items: service ? service.items : []

  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  Grid {
    id: grid
    columns: root.vertical ? 1 : Math.max(1, root.items.length)

    Repeater {
      model: root.items

      WidgetButton {
        id: button
        required property var modelData

        bar: root.bar
        hasVisualContent: true
        fixedWidth: root.vertical ? root.barSize : Style.bar.iconSlot
        fixedHeight: root.vertical ? Style.bar.iconSlot : root.barSize
        // The tooltip is not ours to make plain text, so markup is stripped.
        tooltipText: strings.tn("tooltip.unread", modelData.count)
          .arg(String(modelData.name).replace(/[<>&]/g, ""))
          .arg(Commons.I18n.formatNumber(modelData.count))
        onPressed: if (root.service) root.service.focusApp(modelData.key)

        Image {
          anchors.centerIn: parent
          width: Style.bar.iconSize
          height: Style.bar.iconSize
          scale: button.pressScale
          source: button.modelData.icon
          sourceSize: Qt.size(64, 64)
          fillMode: Image.PreserveAspectFit
          smooth: true
          mipmap: true
        }
      }
    }
  }
}
