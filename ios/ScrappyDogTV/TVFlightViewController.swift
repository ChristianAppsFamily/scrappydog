import SpriteKit
import UIKit

final class TVFlightViewController: UIViewController {
    private let route: TVRoute
    private let dog: TVDog
    private let practice: Bool
    private var skView: SKView!
    private var scene: TVFlightScene!

    init(route: TVRoute, dog: TVDog, practice: Bool) {
        self.route = route
        self.dog = dog
        self.practice = practice
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        let skView = SKView(frame: view.bounds)
        skView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        skView.ignoresSiblingOrder = true
        view.addSubview(skView)
        self.skView = skView

        let scene = TVFlightScene(
            size: view.bounds.size,
            route: route,
            dog: dog,
            practice: practice
        )
        scene.scaleMode = .resizeFill
        scene.onFinished = { [weak self] completed, score, bones in
            self?.showResult(completed: completed, score: score, bones: bones)
        }
        skView.presentScene(scene)
        self.scene = scene
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        scene?.size = view.bounds.size
    }

    override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
        var handled = false
        for press in presses {
            switch press.type {
            case .select, .playPause:
                scene?.flap()
                handled = true
            case .menu:
                scene?.pauseFlight()
                dismiss(animated: true)
                handled = true
            default:
                break
            }
        }
        if !handled {
            super.pressesBegan(presses, with: event)
        }
    }

    private func showResult(completed: Bool, score: Int, bones: Int) {
        let title = completed ? "Route cleared!" : "Flight ended"
        let message = "\(route.name)\nScore \(score) · Bones \(bones)"
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Fly again", style: .default) { [weak self] _ in
            self?.scene?.restart()
        })
        alert.addAction(UIAlertAction(title: "Hangar", style: .cancel) { [weak self] _ in
            self?.dismiss(animated: true)
        })
        present(alert, animated: true)
    }
}
